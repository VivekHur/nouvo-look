import { beforeEach, describe, expect, it } from "vitest";
import * as customerChat from "@/app/api/v1/orders/[number]/messages/route";
import * as adminChat from "@/app/api/v1/admin/orders/[id]/messages/route";
import { GET as notificationsRoute } from "@/app/api/v1/admin/notifications/route";
import * as adminOrdersRoute from "@/app/api/v1/admin/orders/route";
import { GET as orderApi } from "@/app/api/v1/orders/[number]/route";
import { prisma } from "@/server/db";
import { hashToken } from "@/server/auth/service";
import { orderAccessToken } from "@/server/auth/order-link";
import { listCustomerOrders } from "@/server/services/orders";
import { adminHeaders, createUser, ctx, makeRequest, noCtx, resetDb } from "../helpers";

let H: Record<string, string>;
let ip = 0;

async function order(over: { email?: string; userId?: string; locale?: "en" | "fr" } = {}) {
  const o = await prisma.order.create({
    data: {
      paymentMethod: "ON_DELIVERY",
      customerName: "Lea Martin",
      phone: "5712 3456",
      email: over.email ?? `lea-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
      addressText: "Curepipe",
      locale: over.locale ?? "en",
      userId: over.userId,
      subtotal: 500,
      discountTotal: 0,
      deliveryFee: 100,
      total: 600,
    },
  });
  const token = orderAccessToken(o.id);
  await prisma.order.update({ where: { id: o.id }, data: { accessTokenHash: hashToken(token) } });
  return { ...o, token };
}

const customerPost = (o: { number: number; token: string }, body: string, headers: Record<string, string> = {}) =>
  customerChat.POST(
    makeRequest(`/api/v1/orders/${o.number}/messages`, { method: "POST", body: { body }, headers: { "x-order-token": o.token, "x-forwarded-for": `10.9.0.${++ip % 250}`, ...headers } }),
    ctx({ number: String(o.number) }),
  );
const customerGet = (o: { number: number; token: string }, qs = "") =>
  customerChat.GET(makeRequest(`/api/v1/orders/${o.number}/messages${qs}`, { headers: { "x-order-token": o.token } }), ctx({ number: String(o.number) }));
const adminPost = (id: string, body: string) => adminChat.POST(makeRequest("/x", { method: "POST", headers: H, body: { body } }), ctx({ id }));
const adminGet = (id: string, qs = "") => adminChat.GET(makeRequest(`/x${qs}`, { headers: H }), ctx({ id }));

async function mails(to: string) {
  const res = await fetch(`http://mailpit:8025/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
  return ((await res.json()).messages ?? []) as { ID: string; Subject: string }[];
}
async function mailText(id: string) {
  return (await (await fetch(`http://mailpit:8025/api/v1/message/${id}`)).json()).Text as string;
}

beforeEach(async () => {
  await resetDb();
  H = await adminHeaders();
});

describe("order chat", () => {
  it("customer and admin exchange messages; each side sees the other's", async () => {
    const o = await order();
    const sent = await customerPost(o, "Hello! Can you deliver on Saturday?");
    expect(sent.status).toBe(201);
    expect(await sent.json()).toMatchObject({ sender: "CUSTOMER", body: "Hello! Can you deliver on Saturday?" });

    const forAdmin = await (await adminGet(o.id)).json();
    expect(forAdmin.messages.map((m: { body: string }) => m.body)).toEqual(["Hello! Can you deliver on Saturday?"]);

    await adminPost(o.id, "Yes, Saturday 10am works.");
    const forCustomer = await (await customerGet(o)).json();
    expect(forCustomer.messages.map((m: { sender: string }) => m.sender)).toEqual(["CUSTOMER", "ADMIN"]);
  });

  it("polling with `since` returns only newer messages", async () => {
    const o = await order();
    const first = await (await customerPost(o, "one")).json();
    await new Promise((r) => setTimeout(r, 5));
    await adminPost(o.id, "two");
    const newer = await (await customerGet(o, `?since=${encodeURIComponent(new Date(first.createdAt).toISOString())}`)).json();
    expect(newer.messages.map((m: { body: string }) => m.body)).toEqual(["two"]);
  });

  it("validates messages", async () => {
    const o = await order();
    expect((await customerPost(o, "   ")).status).toBe(422);
    expect((await customerPost(o, "x".repeat(2001))).status).toBe(422);
    expect((await customerPost(o, "x".repeat(2000))).status).toBe(201);
  });

  it("only the order's customer (token or account) and the admin can read or write", async () => {
    const owner = await createUser({ email: "owner@example.com", password: "owner-pass-1" });
    const o = await order({ userId: owner.id });
    expect((await customerGet({ number: o.number, token: "wrong" })).status).toBe(404);
    expect((await customerPost({ number: o.number, token: "wrong" }, "hi")).status).toBe(404);
    const anon = await customerChat.GET(makeRequest(`/x`), ctx({ number: String(o.number) }));
    expect(anon.status).toBe(404);
    const { signAccessToken } = await import("@/server/auth/jwt");
    const asOwner = await customerChat.GET(makeRequest("/x", { headers: { authorization: `Bearer ${await signAccessToken({ sub: owner.id, role: "CUSTOMER" })}` } }), ctx({ number: String(o.number) }));
    expect(asOwner.status).toBe(200);
    const asOther = await customerChat.GET(makeRequest("/x", { headers: { authorization: `Bearer ${await signAccessToken({ sub: "someone-else", role: "CUSTOMER" })}` } }), ctx({ number: String(o.number) }));
    expect(asOther.status).toBe(404);
    expect((await adminChat.GET(makeRequest("/x"), ctx({ id: o.id }))).status).toBe(401);
  });

  it("offline sales have no chat", async () => {
    const o = await prisma.order.create({ data: { source: "OFFLINE", status: "COMPLETED", paymentMethod: "CASH", customerName: "A", subtotal: 1, discountTotal: 0, deliveryFee: 0, total: 1 } });
    expect((await adminPost(o.id, "hi")).status).toBe(422);
  });
});

describe("unread indicators", () => {
  it("admin: unread until the admin opens the chat (badge, list, counts)", async () => {
    const a = await order();
    const b = await order();
    await customerPost(a, "question 1");
    await customerPost(a, "question 2");
    await customerPost(b, "hello");
    expect(await (await notificationsRoute(makeRequest("/x", { headers: H }), noCtx)).json()).toMatchObject({ unreadChats: 2 });
    const list = await (await adminOrdersRoute.GET(makeRequest("/api/v1/admin/orders?status=", { headers: H }), noCtx)).json();
    const byId = Object.fromEntries(list.items.map((o: { id: string; unreadMessages: number }) => [o.id, o.unreadMessages]));
    expect(byId).toEqual({ [a.id]: 2, [b.id]: 1 });

    await adminGet(a.id);
    expect(await (await notificationsRoute(makeRequest("/x", { headers: H }), noCtx)).json()).toMatchObject({ unreadChats: 1 });

    // A reply also counts as read.
    await adminPost(b.id, "hi!");
    expect(await (await notificationsRoute(makeRequest("/x", { headers: H }), noCtx)).json()).toMatchObject({ unreadChats: 0 });
  });

  it("customer: unread shop replies show in 'My orders' until the chat is opened", async () => {
    const user = await createUser({ email: "mia@example.com", password: "mia-pass-12" });
    const o = await order({ userId: user.id });
    await adminPost(o.id, "Your order is ready!");
    await adminPost(o.id, "When can we deliver?");
    expect((await listCustomerOrders(user.id))[0].unreadMessages).toBe(2);
    await customerGet(o);
    expect((await listCustomerOrders(user.id))[0].unreadMessages).toBe(0);
  });
});

describe("chat emails", () => {
  it("customer writes → the admin gets an email with a link to the order", async () => {
    const adminEmail = `owner-${Date.now()}@nouvolook.test`;
    await createUser({ email: adminEmail, password: "admin-pass-1", role: "ADMIN" });
    const o = await order();
    await customerPost(o, "Can I change my address?");
    const m = await mails(adminEmail);
    expect(m.map((x) => x.Subject)).toEqual([`New message from Lea Martin (NL-${String(o.number).padStart(6, "0")})`]);
    const text = await mailText(m[0].ID);
    expect(text).toContain("Can I change my address?");
    expect(text).toContain(`/admin/orders/${o.id}`);
  });

  it("admin replies → the customer gets an email in their language, with a working private link", async () => {
    const o = await order({ locale: "fr" });
    await adminPost(o.id, "Livraison samedi à 10h ?");
    const m = await mails(o.email!);
    expect(m.map((x) => x.Subject)).toEqual([`Nouveau message concernant votre commande NL-${String(o.number).padStart(6, "0")}`]);
    const text = await mailText(m[0].ID);
    expect(text).toContain("Livraison samedi à 10h ?");
    const token = decodeURIComponent(text.match(/\?t=([^#\s]+)/)![1]);
    const page = await orderApi(makeRequest("/x", { headers: { "x-order-token": token } }), ctx({ number: String(o.number) }));
    expect(page.status).toBe(200);
  });

  it("at most one email per order every 15 minutes", async () => {
    const o = await order();
    await adminPost(o.id, "first");
    await adminPost(o.id, "second");
    await adminPost(o.id, "third");
    expect(await mails(o.email!)).toHaveLength(1);
    // 16 minutes later, a new message notifies again (if the customer hasn't been on the chat).
    await prisma.order.update({ where: { id: o.id }, data: { customerNotifiedAt: new Date(Date.now() - 16 * 60_000) } });
    await adminPost(o.id, "fourth");
    expect(await mails(o.email!)).toHaveLength(2);
  });

  it("no email while the other side is on the chat right now", async () => {
    const o = await order();
    await customerGet(o); // the customer has the chat open (polling)
    await adminPost(o.id, "Are you there?");
    expect(await mails(o.email!)).toHaveLength(0);
  });
});
