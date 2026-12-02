import { beforeEach, describe, expect, it } from "vitest";
import * as cartRoute from "@/app/api/v1/cart/route";
import * as cartItemsRoute from "@/app/api/v1/cart/items/route";
import * as cartItemRoute from "@/app/api/v1/cart/items/[productId]/route";
import * as ordersRoute from "@/app/api/v1/orders/route";
import * as orderRoute from "@/app/api/v1/orders/[number]/route";
import { POST as registerRoute } from "@/app/api/v1/auth/register/route";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { GET as publicSettingsRoute } from "@/app/api/v1/settings/public/route";
import { prisma } from "@/server/db";
import { storage } from "@/server/storage";
import { addProductPhoto } from "@/server/services/products";
import type { Prisma } from "@/generated/prisma/client";
import { cookiesFrom, createUser, ctx, makeRequest, noCtx, resetDb, testJpeg } from "../helpers";

let categoryId: string;
let ip = 0;
const freshIp = () => ({ "x-forwarded-for": `172.16.${Math.floor(++ip / 250)}.${ip % 250}` });

async function product(over: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  const p = await prisma.product.create({
    data: {
      slug: `p-${Math.random().toString(36).slice(2)}`,
      titleEn: "Linen dress",
      titleFr: "Robe en lin",
      descriptionEn: "Nice",
      categoryId,
      letterSizes: ["M"],
      condition: "GOOD",
      price: 500,
      status: "AVAILABLE",
      publishedAt: new Date(),
      ...over,
    },
  });
  await addProductPhoto(p.id, await testJpeg());
  return p;
}

/** A guest cart (API token mode) containing the given products. */
async function guestCart(...productIds: string[]) {
  let token: string | undefined;
  let view: Record<string, unknown> = {};
  for (const productId of productIds) {
    const res = await cartItemsRoute.POST(
      makeRequest("/api/v1/cart/items", {
        method: "POST",
        body: { productId },
        headers: token ? { "x-cart-token": token } : { "x-auth-mode": "token" },
      }),
      noCtx,
    );
    view = await res.json();
    token ??= view.cartToken as string;
  }
  return { token: token!, view };
}

const checkoutBody = (productIds: string[], expectedTotal: number, over: Record<string, unknown> = {}) => ({
  customerName: "Lea Martin",
  phone: "+230 5712 3456",
  email: "lea@example.com",
  addressText: "12 Royal Road, Curepipe",
  lat: -20.3162,
  lng: 57.5259,
  paymentMethod: "ON_DELIVERY",
  productIds,
  expectedTotal,
  locale: "en",
  ...over,
});

const checkout = (headers: Record<string, string>, body: unknown) =>
  ordersRoute.POST(makeRequest("/api/v1/orders", { method: "POST", body, headers: { ...freshIp(), ...headers } }), noCtx);

async function mailpitMessages(to: string) {
  const res = await fetch(`http://mailpit:8025/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
  return ((await res.json()).messages ?? []) as { Subject: string }[];
}

beforeEach(async () => {
  await resetDb();
  await prisma.setting.create({ data: { id: 1, deliveryFee: 100 } });
  categoryId = (await prisma.category.create({ data: { slug: "dresses", nameEn: "Dresses", nameFr: "Robes", measurementFields: [] } })).id;
});

describe("cart", () => {
  it("creates a guest cart and computes totals on the server (with the delivery fee)", async () => {
    const a = await product({ price: 500 });
    const b = await product({ price: 450, discountType: "PERCENT", discountValue: 15 });
    const { token, view } = await guestCart(a.id, b.id);
    expect(token).toBeTypeOf("string");
    expect(view).toMatchObject({ availableCount: 2, subtotal: 882, discountTotal: 68, deliveryFee: 100, total: 982, canCheckout: true });
  });

  it("website guests get an httpOnly cart cookie", async () => {
    const a = await product();
    const res = await cartItemsRoute.POST(makeRequest("/api/v1/cart/items", { method: "POST", body: { productId: a.id } }), noCtx);
    expect(res.headers.getSetCookie().join()).toMatch(/nl_cart=.+HttpOnly/i);
    expect((await res.json()).cartToken).toBeUndefined();
  });

  it("adding the same item twice keeps one; reserved, sold and hidden items can't be added", async () => {
    const a = await product();
    const { token, view } = await guestCart(a.id, a.id);
    expect((view.items as unknown[]).length).toBe(1);
    for (const status of ["RESERVED", "SOLD"] as const) {
      const p = await product({ status });
      const res = await cartItemsRoute.POST(makeRequest("/x", { method: "POST", body: { productId: p.id }, headers: { "x-cart-token": token } }), noCtx);
      expect(res.status).toBe(409);
    }
    const hidden = await product({ status: "HIDDEN" });
    const res = await cartItemsRoute.POST(makeRequest("/x", { method: "POST", body: { productId: hidden.id }, headers: { "x-cart-token": token } }), noCtx);
    expect(res.status).toBe(404);
  });

  it("removes items", async () => {
    const a = await product();
    const { token } = await guestCart(a.id);
    const res = await cartItemRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: { "x-cart-token": token } }), ctx({ productId: a.id }));
    expect((await res.json()).items).toEqual([]);
  });

  it("an item reserved or sold meanwhile stays listed with a reason, excluded from totals", async () => {
    const a = await product({ price: 500 });
    const b = await product({ price: 300 });
    const c = await product({ price: 200 });
    const { token } = await guestCart(a.id, b.id, c.id);
    await prisma.product.update({ where: { id: b.id }, data: { status: "RESERVED" } });
    await prisma.product.update({ where: { id: c.id }, data: { status: "SOLD", soldAt: new Date() } });
    const view = await (await cartRoute.GET(makeRequest("/api/v1/cart", { headers: { "x-cart-token": token } }), noCtx)).json();
    const reasons = Object.fromEntries(view.items.map((i: { productId: string; reason: string | null }) => [i.productId, i.reason]));
    expect(reasons).toEqual({ [a.id]: null, [b.id]: "RESERVED", [c.id]: "SOLD" });
    expect(view).toMatchObject({ availableCount: 1, subtotal: 500, total: 600, canCheckout: true });
  });
});

describe("checkout", () => {
  it("places the order: items reserved, totals and fee from the server, snapshot kept, cart emptied, email sent", async () => {
    const email = `lea-${Date.now()}@example.com`;
    const a = await product({ price: 500 });
    const b = await product({ price: 300, discountType: "SALE_PRICE", discountValue: 250 });
    const { token } = await guestCart(a.id, b.id);

    const res = await checkout({ "x-cart-token": token }, checkoutBody([a.id, b.id], 850, { email, locale: "fr" }));
    expect(res.status).toBe(201);
    const placed = await res.json();
    expect(placed).toMatchObject({ number: expect.any(Number), displayNumber: expect.stringMatching(/^NL-\d{6}$/), status: "PLACED", total: 850 });
    expect(placed.orderUrl).toContain(`/fr/orders/${placed.number}?t=`);

    const order = await prisma.order.findUniqueOrThrow({ where: { number: placed.number }, include: { items: true } });
    expect(order).toMatchObject({
      status: "PLACED",
      source: "WEBSITE",
      paymentMethod: "ON_DELIVERY",
      subtotal: 750,
      discountTotal: 50,
      deliveryFee: 100,
      total: 850,
      phone: "+230 5712 3456",
      lat: -20.3162,
      lng: 57.5259,
      locale: "fr",
    });
    expect(order.accessTokenHash).not.toContain(placed.accessToken);
    for (const item of order.items) {
      expect(item.state).toBe("ACTIVE");
      expect(await storage().get(item.imageKey!)).not.toBeNull();
    }
    expect((await prisma.product.findMany({ where: { id: { in: [a.id, b.id] } } })).map((p) => p.status)).toEqual(["RESERVED", "RESERVED"]);

    const cart = await (await cartRoute.GET(makeRequest("/x", { headers: { "x-cart-token": token } }), noCtx)).json();
    expect(cart.items).toEqual([]);

    const mails = await mailpitMessages(email);
    expect(mails.map((m) => m.Subject)).toEqual([`Votre commande Nouvo Look ${placed.displayNumber}`]);
  });

  it("the delivery fee is locked when the order is placed", async () => {
    const a = await product({ price: 500 });
    const { token } = await guestCart(a.id);
    const placed = await (await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600))).json();
    await prisma.setting.update({ where: { id: 1 }, data: { deliveryFee: 250 } });
    const order = await prisma.order.findUniqueOrThrow({ where: { number: placed.number } });
    expect(order).toMatchObject({ deliveryFee: 100, total: 600 });
  });

  it("two customers ordering the same piece at the same time: exactly one gets it", async () => {
    const a = await product();
    const first = await guestCart(a.id);
    const second = await guestCart(a.id);
    const results = await Promise.all([
      checkout({ "x-cart-token": first.token }, checkoutBody([a.id], 600, { email: "one@example.com" })),
      checkout({ "x-cart-token": second.token }, checkoutBody([a.id], 600, { email: "two@example.com" })),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const loser = results.find((r) => r.status === 409)!;
    expect(await loser.json()).toMatchObject({ error: { code: "ITEMS_UNAVAILABLE", details: { productIds: [a.id] } } });
    expect(await prisma.order.count()).toBe(1);
    expect(await prisma.orderItem.count()).toBe(1);
  });

  it("if one item is taken, nothing is reserved", async () => {
    const a = await product();
    const b = await product();
    const { token } = await guestCart(a.id, b.id);
    await prisma.product.update({ where: { id: b.id }, data: { status: "RESERVED" } });
    const res = await checkout({ "x-cart-token": token }, checkoutBody([a.id, b.id], 1100));
    expect(res.status).toBe(409);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("AVAILABLE");
    expect(await prisma.order.count()).toBe(0);
  });

  it("refuses if the price changed since the customer saw it (and reserves nothing)", async () => {
    const a = await product({ price: 500 });
    const { token } = await guestCart(a.id);
    await prisma.product.update({ where: { id: a.id }, data: { price: 650 } });
    const res = await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: "PRICE_CHANGED", details: { total: 750 } } });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("AVAILABLE");
  });

  it("ignores any price the client might send; only expectedTotal is compared", async () => {
    const a = await product({ price: 500 });
    const { token } = await guestCart(a.id);
    const res = await checkout({ "x-cart-token": token }, { ...checkoutBody([a.id], 600), price: 1, total: 1, deliveryFee: 0 });
    expect(res.status).toBe(201);
    expect((await prisma.order.findFirstOrThrow()).total).toBe(600);
  });

  it("refuses items that aren't in the customer's cart", async () => {
    const a = await product();
    const b = await product();
    const { token } = await guestCart(a.id);
    expect((await checkout({ "x-cart-token": token }, checkoutBody([a.id, b.id], 1100))).status).toBe(422);
    expect((await checkout({}, checkoutBody([a.id], 600))).status).toBe(422); // no cart at all
  });

  it("validates contact details, address and the map pin", async () => {
    const a = await product();
    const { token } = await guestCart(a.id);
    const bad = [
      { phone: "123" },
      { phone: "call me" },
      { email: "not-an-email" },
      { customerName: "" },
      { addressText: "" },
      { lat: 48.85, lng: 2.35 }, // Paris
      { lat: -20.3, lng: null }, // half a pin
      { paymentMethod: "CARD" },
    ];
    for (const over of bad) {
      const res = await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600, over));
      expect(res.status, JSON.stringify(over)).toBe(422);
    }
    const noPin = await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600, { lat: null, lng: null }));
    expect(noPin.status).toBe(201);
  });

  it("Pay by QR needs the QR code to be set up, and the order page then shows it", async () => {
    const a = await product();
    const { token } = await guestCart(a.id);
    const refused = await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600, { paymentMethod: "QR" }));
    expect(refused.status).toBe(422);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("AVAILABLE");

    await storage().put("settings/payment-qr-test.png", await testJpeg(), "image/png");
    await prisma.setting.update({ where: { id: 1 }, data: { paymentQrKey: "settings/payment-qr-test.png" } });
    const ok = await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600, { paymentMethod: "QR" }));
    expect(ok.status).toBe(201);
    const placed = await ok.json();
    const order = await (await orderRoute.GET(makeRequest("/x", { headers: { "x-order-token": placed.accessToken } }), ctx({ number: String(placed.number) }))).json();
    expect(order).toMatchObject({ paymentMethod: "QR", paymentQrUrl: "/media/settings/payment-qr-test.png", total: 600 });
  });
});

describe("order page access", () => {
  it("works with the private token, in the requested language; anything else is 'not found'", async () => {
    const a = await product();
    const { token } = await guestCart(a.id);
    const placed = await (await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600))).json();
    const get = (headers: Record<string, string>, number = String(placed.number)) =>
      orderRoute.GET(makeRequest(`/api/v1/orders/${number}?locale=fr`, { headers }), ctx({ number }));

    const ok = await get({ "x-order-token": placed.accessToken });
    expect(ok.status).toBe(200);
    expect((await ok.json()).items[0].title).toBe("Robe en lin");
    expect((await get({ "x-order-token": "wrong" })).status).toBe(404);
    expect((await get({})).status).toBe(404);
    expect((await get({ "x-order-token": placed.accessToken }, "999999")).status).toBe(404);
  });
});

describe("customer accounts", () => {
  it("registering logs in and merges the guest cart; orders are then linked to the account", async () => {
    const a = await product();
    const { token: cartToken } = await guestCart(a.id);
    const reg = await registerRoute(
      makeRequest("/api/v1/auth/register", {
        method: "POST",
        headers: { "x-auth-mode": "token", ...freshIp() },
        body: { name: "Lea Martin", email: "Lea@Example.com", password: "secret-pass-1", phone: "57123456", cartToken },
      }),
      noCtx,
    );
    expect(reg.status).toBe(200);
    const { accessToken, user } = await reg.json();
    expect(user).toMatchObject({ email: "lea@example.com", role: "CUSTOMER" });
    const auth = { authorization: `Bearer ${accessToken}` };

    const cart = await (await cartRoute.GET(makeRequest("/x", { headers: auth }), noCtx)).json();
    expect(cart.items.map((i: { productId: string }) => i.productId)).toEqual([a.id]);
    expect(await prisma.cart.count()).toBe(1); // the guest cart was merged away

    const placed = await (await checkout(auth, checkoutBody([a.id], 600))).json();
    expect((await prisma.order.findFirstOrThrow()).userId).toBe(user.id);

    const mine = await (await ordersRoute.GET(makeRequest("/api/v1/orders", { headers: auth }), noCtx)).json();
    expect(mine.items).toMatchObject([{ number: placed.number, status: "PLACED", total: 600, itemCount: 1 }]);
    const own = await orderRoute.GET(makeRequest("/x", { headers: auth }), ctx({ number: String(placed.number) }));
    expect(own.status).toBe(200); // the owner doesn't need the token
  });

  it("other customers can't see someone else's order", async () => {
    const a = await product();
    const { token } = await guestCart(a.id);
    const placed = await (await checkout({ "x-cart-token": token }, checkoutBody([a.id], 600))).json();
    await createUser({ email: "eve@example.com", password: "eve-password-1" });
    const login = await (
      await loginRoute(makeRequest("/x", { method: "POST", headers: { "x-auth-mode": "token", ...freshIp() }, body: { email: "eve@example.com", password: "eve-password-1" } }), noCtx)
    ).json();
    const res = await orderRoute.GET(makeRequest("/x", { headers: { authorization: `Bearer ${login.accessToken}` } }), ctx({ number: String(placed.number) }));
    expect(res.status).toBe(404);
  });

  it("website login merges the guest cart cookie and clears it", async () => {
    const a = await product();
    const add = await cartItemsRoute.POST(makeRequest("/x", { method: "POST", body: { productId: a.id } }), noCtx);
    const guestCookie = cookiesFrom(add).nl_cart;
    await createUser({ email: "mia@example.com", password: "mia-password-1" });
    const res = await loginRoute(
      makeRequest("/x", { method: "POST", headers: freshIp(), cookies: { nl_cart: guestCookie }, body: { email: "mia@example.com", password: "mia-password-1" } }),
      noCtx,
    );
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie().join()).toMatch(/nl_cart=;/);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "mia@example.com" }, include: { cart: { include: { items: true } } } });
    expect(user.cart?.items.map((i) => i.productId)).toEqual([a.id]);
  });

  it("refuses a duplicate email and a short password", async () => {
    await createUser({ email: "taken@example.com", password: "whatever-123" });
    const dup = await registerRoute(
      makeRequest("/x", { method: "POST", headers: freshIp(), body: { name: "X Y", email: "taken@example.com", password: "long-enough-1" } }),
      noCtx,
    );
    expect(dup.status).toBe(409);
    const short = await registerRoute(makeRequest("/x", { method: "POST", headers: freshIp(), body: { name: "X Y", email: "new@example.com", password: "short" } }), noCtx);
    expect(short.status).toBe(422);
  });
});

describe("public settings", () => {
  it("returns the delivery fee and whether Pay by QR is available", async () => {
    expect(await (await publicSettingsRoute(makeRequest("/x"), noCtx)).json()).toMatchObject({ deliveryFee: 100, paymentQrAvailable: false, paymentQrUrl: null });
  });
});

describe("cart with nothing orderable", () => {
  it("shows no delivery fee or total", async () => {
    await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1, deliveryFee: 100 } });
    const cat = await prisma.category.findFirst();
    const p = await prisma.product.create({
      data: { slug: "x-only", titleEn: "X", descriptionEn: "d", categoryId: cat!.id, letterSizes: ["M"], condition: "GOOD", price: 500, status: "AVAILABLE" },
    });
    const add = await cartItemsRoute.POST(makeRequest("/x", { method: "POST", body: { productId: p.id }, headers: { "x-auth-mode": "token" } }), noCtx);
    const { cartToken } = await add.json();
    await prisma.product.update({ where: { id: p.id }, data: { status: "RESERVED" } });
    const view = await (await cartRoute.GET(makeRequest("/x", { headers: { "x-cart-token": cartToken } }), noCtx)).json();
    expect(view).toMatchObject({ availableCount: 0, subtotal: 0, deliveryFee: 0, total: 0, canCheckout: false });
  });
});
