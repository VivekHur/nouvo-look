import { beforeEach, describe, expect, it } from "vitest";
import * as statusRoute from "@/app/api/v1/admin/orders/[id]/status/route";
import * as settingsRoute from "@/app/api/v1/admin/settings/route";
import { GET as publicSettingsRoute } from "@/app/api/v1/settings/public/route";
import { POST as forgotRoute } from "@/app/api/v1/auth/password/forgot/route";
import { POST as resetRoute } from "@/app/api/v1/auth/password/reset/route";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { POST as refreshRoute } from "@/app/api/v1/auth/refresh/route";
import { GET as orderApi } from "@/app/api/v1/orders/[number]/route";
import { prisma } from "@/server/db";
import { hashToken } from "@/server/auth/service";
import { orderAccessToken } from "@/server/auth/order-link";
import { sendNewOrderAlert } from "@/server/email/new-order-admin";
import { LEGAL } from "@/content/legal";
import { adminHeaders, createUser, ctx, makeRequest, noCtx, resetDb } from "../helpers";

let H: Record<string, string>;
let ip = 0;
const freshIp = () => ({ "x-forwarded-for": `10.77.${Math.floor(++ip / 250)}.${ip % 250}` });

async function mails(to: string) {
  const res = await fetch(`http://mailpit:8025/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
  return ((await res.json()).messages ?? []) as { ID: string; Subject: string }[];
}
const mailText = async (id: string) => (await (await fetch(`http://mailpit:8025/api/v1/message/${id}`)).json()).Text as string;
const uniqueEmail = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

async function websiteOrder(over: { email?: string; locale?: "en" | "fr"; paymentMethod?: "QR" | "ON_DELIVERY" } = {}) {
  const cat = await prisma.category.create({ data: { slug: `c-${Math.random().toString(36).slice(2)}`, nameEn: "Dresses", nameFr: "Robes" } });
  const p = await prisma.product.create({
    data: { slug: `p-${Math.random().toString(36).slice(2)}`, titleEn: "Linen dress", descriptionEn: "d", categoryId: cat.id, letterSizes: ["M"], condition: "GOOD", price: 500, status: "RESERVED" },
  });
  const o = await prisma.order.create({
    data: {
      paymentMethod: over.paymentMethod ?? "QR",
      customerName: "Lea Martin",
      phone: "5712 3456",
      email: over.email ?? uniqueEmail("lea"),
      addressText: "Royal Road, Curepipe",
      lat: -20.3,
      lng: 57.5,
      locale: over.locale ?? "en",
      subtotal: 500,
      discountTotal: 0,
      deliveryFee: 100,
      total: 600,
      items: { create: { productId: p.id, titleEn: "Linen dress", categoryName: "Dresses", letterSizes: ["M"], euSizes: [], condition: "GOOD", originalPrice: 500, discountAmount: 0, finalPrice: 500 } },
    },
  });
  await prisma.order.update({ where: { id: o.id }, data: { accessTokenHash: hashToken(orderAccessToken(o.id)) } });
  return o;
}
const setStatus = (id: string, status: string) => statusRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { status } }), ctx({ id }));

beforeEach(async () => {
  await resetDb();
  H = await adminHeaders();
});

describe("order status emails", () => {
  it("customer gets one email per status (paid, out for delivery, completed), in their language, with a working link", async () => {
    const o = await websiteOrder({ locale: "fr" });
    await setStatus(o.id, "PAID");
    await setStatus(o.id, "PLACED"); // mistake…
    await setStatus(o.id, "PAID"); // …no second "paid" email
    await setStatus(o.id, "OUT_FOR_DELIVERY");
    await setStatus(o.id, "COMPLETED");
    const n = `NL-${String(o.number).padStart(6, "0")}`;
    const subjects = (await mails(o.email!)).map((m) => m.Subject).sort();
    expect(subjects).toEqual([`Merci pour votre commande ${n}`, `Paiement reçu pour la commande ${n}`, `Votre commande ${n} est en route`].sort());

    const paidMail = (await mails(o.email!)).find((m) => m.Subject.startsWith("Paiement"))!;
    const text = await mailText(paidMail.ID);
    expect(text).toContain("Rs 600");
    const token = decodeURIComponent(text.match(/\?t=([^\s]+)/)![1]);
    expect((await orderApi(makeRequest("/x", { headers: { "x-order-token": token } }), ctx({ number: String(o.number) }))).status).toBe(200);
  });

  it("cancelling emails the customer", async () => {
    const o = await websiteOrder();
    await setStatus(o.id, "CANCELLED");
    expect((await mails(o.email!)).map((m) => m.Subject)).toEqual([`Your order NL-${String(o.number).padStart(6, "0")} has been cancelled`]);
  });
});

describe("new order alert", () => {
  it("emails the admin with the order summary and a link to the admin", async () => {
    const adminEmail = uniqueEmail("owner");
    await createUser({ email: adminEmail, password: "admin-pass-1", role: "ADMIN" });
    const o = await websiteOrder({ paymentMethod: "ON_DELIVERY" });
    await sendNewOrderAlert(o.id);
    const [m] = await mails(adminEmail);
    expect(m.Subject).toBe(`New order NL-${String(o.number).padStart(6, "0")} · Rs 600 · Pay on delivery`);
    const text = await mailText(m.ID);
    for (const s of ["Linen dress", "Lea Martin", "5712 3456", "Royal Road, Curepipe", `/admin/orders/${o.id}`, "google.com/maps"]) expect(text).toContain(s);
  });
});

describe("forgot password", () => {
  const forgot = (email: string, locale = "en") =>
    forgotRoute(makeRequest("/x", { method: "POST", headers: freshIp(), body: { email, locale } }), noCtx);
  const reset = (token: string, password: string) => resetRoute(makeRequest("/x", { method: "POST", body: { token, password } }), noCtx);
  const tokenFromMail = async (to: string) => {
    const [m] = await mails(to);
    return decodeURIComponent((await mailText(m.ID)).match(/reset\?token=([^\s]+)/)![1]);
  };

  it("sends a link; the link sets a new password once, and logs out other devices", async () => {
    const email = uniqueEmail("mia");
    await createUser({ email, password: "old-password-1" });
    // an existing session on another device
    const old = await (await loginRoute(makeRequest("/x", { method: "POST", headers: { "x-auth-mode": "token", ...freshIp() }, body: { email, password: "old-password-1" } }), noCtx)).json();

    expect((await forgot(email)).status).toBe(202);
    const token = await tokenFromMail(email);
    expect((await reset(token, "short")).status).toBe(422);
    expect((await reset(token, "new-password-1")).status).toBe(200);
    expect((await reset(token, "another-pass-1")).status).toBe(400); // single use

    const login = (password: string) => loginRoute(makeRequest("/x", { method: "POST", headers: freshIp(), body: { email, password } }), noCtx);
    expect((await login("old-password-1")).status).toBe(401);
    expect((await login("new-password-1")).status).toBe(200);
    const refreshOld = await refreshRoute(makeRequest("/x", { method: "POST", body: { refreshToken: old.refreshToken } }), noCtx);
    expect(refreshOld.status).toBe(401);
  });

  it("answers the same for unknown emails (no account leak) and never resets the admin", async () => {
    expect((await forgot(uniqueEmail("nobody"))).status).toBe(202);
    const adminEmail = uniqueEmail("admin");
    await createUser({ email: adminEmail, password: "admin-pass-1", role: "ADMIN" });
    expect((await forgot(adminEmail)).status).toBe(202);
    expect(await mails(adminEmail)).toHaveLength(0);
  });

  it("expired and replaced links don't work; emails follow the language", async () => {
    const email = uniqueEmail("zoe");
    await createUser({ email, password: "old-password-1" });
    await forgot(email, "fr");
    const first = await tokenFromMail(email);
    expect((await mails(email))[0].Subject).toBe("Réinitialisez votre mot de passe Nouvo Look");
    await forgot(email, "fr");
    expect((await reset(first, "new-password-1")).status).toBe(400); // replaced by the newer link
    const second = (await prisma.passwordResetToken.findFirstOrThrow({ where: { usedAt: null } })).id;
    await prisma.passwordResetToken.update({ where: { id: second }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const latest = await tokenFromMail(email);
    expect((await reset(latest, "new-password-1")).status).toBe(400); // expired
  });
});

describe("contact details", () => {
  const patch = (body: unknown) => settingsRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body }), noCtx);

  it("are validated, can be cleared, and are public with call/WhatsApp links", async () => {
    for (const bad of [{ contactEmail: "nope" }, { contactPhone: "12" }, { instagramUrl: "http://instagram.com/x" }, { instagramUrl: "https://evil.com/instagram.com" }, { facebookUrl: "javascript:alert(1)" }]) {
      expect((await patch(bad)).status, JSON.stringify(bad)).toBe(422);
    }
    const ok = await patch({ contactEmail: "hello@nouvolook.mu", contactPhone: "5712 3456", instagramUrl: "https://www.instagram.com/nouvolook", facebookUrl: "" });
    expect(ok.status).toBe(200);
    const pub = await (await publicSettingsRoute(makeRequest("/x"), noCtx)).json();
    expect(pub.contact).toEqual({
      email: "hello@nouvolook.mu",
      phone: "5712 3456",
      phoneHref: "tel:57123456",
      whatsappUrl: "https://wa.me/23057123456",
      instagramUrl: "https://www.instagram.com/nouvolook",
      facebookUrl: null,
    });
    await patch({ contactEmail: "" });
    expect((await (await publicSettingsRoute(makeRequest("/x"), noCtx)).json()).contact.email).toBeNull();
  });
});

describe("policy pages", () => {
  it("English and French have the same pages and the same structure, with no empty text", () => {
    for (const slug of ["privacy", "terms", "returns"] as const) {
      const en = LEGAL.en[slug];
      const fr = LEGAL.fr[slug];
      expect(fr.sections.length, slug).toBe(en.sections.length);
      en.sections.forEach((s, i) => expect(fr.sections[i].paragraphs.length, `${slug} #${i}`).toBe(s.paragraphs.length));
      for (const page of [en, fr]) {
        expect(page.title && page.intro).toBeTruthy();
        expect(page.sections.flatMap((s) => [s.heading, ...s.paragraphs]).every((t) => t.trim().length > 0)).toBe(true);
      }
    }
  });
});
