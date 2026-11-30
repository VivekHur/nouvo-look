import { beforeEach, describe, expect, it } from "vitest";
import * as ordersRoute from "@/app/api/v1/admin/orders/route";
import * as orderRoute from "@/app/api/v1/admin/orders/[id]/route";
import * as statusRoute from "@/app/api/v1/admin/orders/[id]/status/route";
import * as salesRoute from "@/app/api/v1/admin/sales/route";
import * as exportRoute from "@/app/api/v1/admin/sales/export/route";
import * as sellRoute from "@/app/api/v1/admin/products/[id]/sell/route";
import { prisma } from "@/server/db";
import { computeOrderTotals, computePrice } from "@/lib/pricing";
import { snapshotFields, snapshotInclude } from "@/server/services/snapshot";
import { contactLinks } from "@/server/services/admin-orders";
import type { Prisma } from "@/generated/prisma/client";
import { adminHeaders, ctx, makeRequest, noCtx, resetDb } from "../helpers";

let H: Record<string, string>;
let dresses: string;
let tops: string;
let batchId: string;
let n = 0;

async function product(over: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  n++;
  return prisma.product.create({
    data: { slug: `p${n}`, titleEn: `Item ${n}`, descriptionEn: "d", categoryId: dresses, letterSizes: ["M"], condition: "GOOD", price: 500, status: "AVAILABLE", publishedAt: new Date(), ...over },
  });
}

/** A website order reserving these products (same rows checkout creates). */
async function websiteOrder(productIds: string[], over: Partial<Prisma.OrderUncheckedCreateInput> = {}) {
  const products = await prisma.product.findMany({ where: { id: { in: productIds } }, include: snapshotInclude, orderBy: { slug: "asc" } });
  const items = products.map((p) => snapshotFields(p, computePrice(p), null));
  await prisma.product.updateMany({ where: { id: { in: productIds } }, data: { status: "RESERVED" } });
  return prisma.order.create({
    data: {
      paymentMethod: "QR",
      customerName: "Lea Martin",
      phone: "5712 3456",
      email: "lea@example.com",
      addressText: "Royal Road, Curepipe",
      ...computeOrderTotals(items, 100),
      ...over,
      items: { create: items },
    },
    include: { items: true },
  });
}

const setStatus = (id: string, status: string) =>
  statusRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { status } }), ctx({ id }));

beforeEach(async () => {
  await resetDb();
  n = 0;
  H = await adminHeaders();
  dresses = (await prisma.category.create({ data: { slug: "dresses", nameEn: "Dresses", nameFr: "Robes" } })).id;
  tops = (await prisma.category.create({ data: { slug: "tops", nameEn: "Tops", nameFr: "Hauts" } })).id;
  batchId = (await prisma.batch.create({ data: { name: "December drop" } })).id;
});

describe("order status", () => {
  it("paid → out for delivery → completed: dates recorded, items and products sold", async () => {
    const a = await product();
    const b = await product();
    const order = await websiteOrder([a.id, b.id]);

    const paid = await (await setStatus(order.id, "PAID")).json();
    expect(paid.status).toBe("PAID");
    expect(paid.paidAt).toBeTruthy();
    const out = await (await setStatus(order.id, "OUT_FOR_DELIVERY")).json();
    expect(out.outForDeliveryAt).toBeTruthy();
    const done = await (await setStatus(order.id, "COMPLETED")).json();
    expect(done.completedAt).toBeTruthy();
    expect(done.paidAt).toBe(paid.paidAt); // unchanged

    const items = await prisma.orderItem.findMany({ where: { orderId: order.id } });
    expect(items.every((i) => i.state === "SOLD" && i.soldAt)).toBe(true);
    const products = await prisma.product.findMany({ where: { id: { in: [a.id, b.id] } } });
    expect(products.every((p) => p.status === "SOLD" && p.soldAt)).toBe(true);
  });

  it("completing a pay-on-delivery order records the payment date", async () => {
    const a = await product();
    const order = await websiteOrder([a.id], { paymentMethod: "ON_DELIVERY" });
    const done = await (await setStatus(order.id, "COMPLETED")).json();
    expect(done.paidAt).toBeTruthy();
  });

  it("cancelling releases every reserved item back on sale", async () => {
    const a = await product();
    const b = await product();
    const order = await websiteOrder([a.id, b.id]);
    const res = await setStatus(order.id, "CANCELLED");
    expect(res.status).toBe(200);
    expect((await res.json()).cancelledAt).toBeTruthy();
    expect((await prisma.orderItem.findMany({ where: { orderId: order.id } })).map((i) => i.state)).toEqual(["RELEASED", "RELEASED"]);
    expect((await prisma.product.findMany({ where: { id: { in: [a.id, b.id] } } })).map((p) => p.status)).toEqual(["AVAILABLE", "AVAILABLE"]);
  });

  it("can't cancel once an item was marked sold; completing then sells the rest", async () => {
    const a = await product();
    const b = await product();
    const order = await websiteOrder([a.id, b.id]);
    await sellRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: {} }), ctx({ id: a.id }));
    const detail = await (await orderRoute.GET(makeRequest("/x", { headers: H }), ctx({ id: order.id }))).json();
    expect(detail.allowedStatuses).not.toContain("CANCELLED");
    expect((await setStatus(order.id, "CANCELLED")).status).toBe(409);
    expect((await setStatus(order.id, "COMPLETED")).status).toBe(200);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("SOLD");
  });

  it("open statuses can go back (mistake), completed and cancelled are final", async () => {
    const a = await product();
    const order = await websiteOrder([a.id]);
    await setStatus(order.id, "PAID");
    expect((await (await setStatus(order.id, "PLACED")).json()).status).toBe("PLACED");
    await setStatus(order.id, "COMPLETED");
    for (const s of ["PLACED", "PAID", "CANCELLED"]) expect((await setStatus(order.id, s)).status).toBe(409);

    const b = await product();
    const other = await websiteOrder([b.id]);
    await setStatus(other.id, "CANCELLED");
    expect((await setStatus(other.id, "PAID")).status).toBe(409);
  });

  it("two simultaneous changes: only one applies", async () => {
    const a = await product();
    const order = await websiteOrder([a.id]);
    const results = await Promise.all([setStatus(order.id, "COMPLETED"), setStatus(order.id, "CANCELLED")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const p = await prisma.product.findUniqueOrThrow({ where: { id: a.id } });
    const o = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(o.status === "COMPLETED" ? p.status === "SOLD" : p.status === "AVAILABLE").toBe(true);
  });

  it("rejects unknown statuses and is admin-only", async () => {
    const a = await product();
    const order = await websiteOrder([a.id]);
    expect((await setStatus(order.id, "SHIPPED")).status).toBe(422);
    const anon = await statusRoute.POST(makeRequest("/x", { method: "POST", body: { status: "PAID" } }), ctx({ id: order.id }));
    expect(anon.status).toBe(401);
  });
});

describe("orders list and detail", () => {
  it("new orders come first and are marked seen when opened", async () => {
    const old = await websiteOrder([(await product()).id], { placedAt: new Date(Date.now() - 86_400_000), adminViewedAt: new Date() });
    const fresh = await websiteOrder([(await product()).id]);
    const list = await (await ordersRoute.GET(makeRequest("/api/v1/admin/orders?status=", { headers: H }), noCtx)).json();
    expect(list.items.map((o: { id: string }) => o.id)).toEqual([fresh.id, old.id]);
    expect(list.items[0].isNew).toBe(true);
    expect(list.counts.NEW).toBe(1);

    await orderRoute.GET(makeRequest("/x", { headers: H }), ctx({ id: fresh.id }));
    const after = await (await ordersRoute.GET(makeRequest("/api/v1/admin/orders?status=NEW", { headers: H }), noCtx)).json();
    expect(after.items).toEqual([]);
  });

  it("filters by status and searches by number, name, phone and email", async () => {
    const a = await websiteOrder([(await product()).id], { customerName: "Anaïs Dupont", phone: "+230 5999 1111", email: "anais@example.com" });
    await websiteOrder([(await product()).id], { customerName: "Bea Ng" });
    await setStatus(a.id, "PAID");
    const get = async (qs: string) => (await (await ordersRoute.GET(makeRequest(`/api/v1/admin/orders?${qs}`, { headers: H }), noCtx)).json()).items.map((o: { id: string }) => o.id);
    expect(await get("status=PAID")).toEqual([a.id]);
    expect(await get(`q=NL-${String(a.number).padStart(6, "0")}`)).toEqual([a.id]);
    expect(await get("q=anais")).toEqual([a.id]);
    expect(await get("q=5999")).toEqual([a.id]);
    expect((await get("status=OPEN")).length).toBe(2);
  });

  it("offline sales are not in the orders list", async () => {
    const p = await product();
    await sellRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { customerName: "Walk-in", paymentMethod: "CASH" } }), ctx({ id: p.id }));
    const list = await (await ordersRoute.GET(makeRequest("/api/v1/admin/orders?status=", { headers: H }), noCtx)).json();
    expect(list.total).toBe(0);
  });

  it("saves private notes and never exposes the access token hash", async () => {
    const order = await websiteOrder([(await product()).id], { accessTokenHash: "secret-hash" });
    const res = await orderRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body: { adminNotes: "Deliver Saturday 10am" } }), ctx({ id: order.id }));
    const body = await res.json();
    expect(body.adminNotes).toBe("Deliver Saturday 10am");
    expect(JSON.stringify(body)).not.toContain("secret-hash");
  });

  it("builds contact links for the delivery", () => {
    expect(contactLinks({ phone: "5712 3456", lat: -20.3, lng: 57.5 })).toEqual({
      tel: "tel:57123456",
      whatsapp: "https://wa.me/23057123456",
      googleMaps: "https://www.google.com/maps/search/?api=1&query=-20.3,57.5",
      osm: "https://www.openstreetmap.org/?mlat=-20.3&mlon=57.5#map=17/-20.3/57.5",
    });
    expect(contactLinks({ phone: "+230 5712 3456", lat: null, lng: null }).whatsapp).toBe("https://wa.me/23057123456");
  });
});

describe("sales history", () => {
  const sales = async (qs: string) => (await salesRoute.GET(makeRequest(`/api/v1/admin/sales?${qs}`, { headers: H }), noCtx)).json();

  it("includes completed website orders and offline sales, not cancelled or open ones", async () => {
    const done = await websiteOrder([(await product({ price: 500 })).id, (await product({ price: 300, discountType: "PERCENT", discountValue: 10 })).id]);
    await setStatus(done.id, "COMPLETED");
    const cancelled = await websiteOrder([(await product()).id]);
    await setStatus(cancelled.id, "CANCELLED");
    await websiteOrder([(await product()).id]); // still open
    const offline = await product({ price: 400 });
    await sellRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { customerName: "Walk-in", paymentMethod: "CASH", finalPrice: 350, deliveryFee: 0 } }), ctx({ id: offline.id }));

    const res = await sales("");
    expect(res.count).toBe(3);
    expect(res.totals).toEqual({ itemsSold: 3, orders: 2, originalValue: 1200, discounts: 80, itemRevenue: 1120, deliveryFees: 100, total: 1220 });
  });

  it("filters by date (Mauritius days), category, batch and payment method", async () => {
    const d1 = await product({ categoryId: dresses, batchId });
    const t1 = await product({ categoryId: tops });
    const o1 = await websiteOrder([d1.id, t1.id], { paymentMethod: "QR" });
    await setStatus(o1.id, "COMPLETED");
    // An older sale, sold on 2026-01-15 (offline)
    const old = await product({ categoryId: dresses });
    await sellRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { customerName: "A", paymentMethod: "CASH", soldOn: "2026-01-15" } }), ctx({ id: old.id }));

    expect((await sales("")).count).toBe(2); // default: this month
    expect((await sales("from=2026-01-15&to=2026-01-15")).count).toBe(1);
    expect((await sales("from=2026-01-16&to=2026-01-31")).count).toBe(0);
    expect((await sales(`from=2026-01-01&to=2099-12-31&categoryId=${dresses}`)).count).toBe(2);
    expect((await sales(`from=2026-01-01&to=2099-12-31&batchId=${batchId}`)).count).toBe(1);
    expect((await sales("from=2026-01-01&to=2099-12-31&paymentMethod=CASH")).count).toBe(1);
  });

  it("a delivery fee is only counted when the whole order is in the filtered list", async () => {
    const d = await product({ categoryId: dresses, price: 500 });
    const t = await product({ categoryId: tops, price: 300 });
    const o = await websiteOrder([d.id, t.id]);
    await setStatus(o.id, "COMPLETED");
    expect((await sales("")).totals).toMatchObject({ itemRevenue: 800, deliveryFees: 100, total: 900 });
    expect((await sales(`categoryId=${dresses}`)).totals).toMatchObject({ itemRevenue: 500, deliveryFees: 0, total: 500 });
  });

  it("keeps the snapshot even after the product is edited or deleted", async () => {
    const p = await product({ titleEn: "Original title", price: 500 });
    const o = await websiteOrder([p.id]);
    await setStatus(o.id, "COMPLETED");
    await prisma.product.update({ where: { id: p.id }, data: { titleEn: "Renamed", price: 999, deletedAt: new Date() } });
    await prisma.category.update({ where: { id: dresses }, data: { nameEn: "Gowns" } });
    const res = await sales("");
    expect(res.items[0]).toMatchObject({ title: "Original title", categoryName: "Dresses", finalPrice: 500 });
  });
});

describe("CSV export", () => {
  it("downloads every matching sale with full details, Excel-friendly and safe", async () => {
    const p = await product({ titleEn: "Robe \"Été\", fleurie", titleFr: "Robe d'été", brand: "=HYPERLINK(evil)", price: 500 });
    const o = await websiteOrder([p.id], { customerName: "Anaïs; Dupont", addressText: "Line 1\nLine 2", lat: -20.3, lng: 57.5 });
    await setStatus(o.id, "COMPLETED");

    const res = await exportRoute.GET(makeRequest("/api/v1/admin/sales/export", { headers: H }), noCtx);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="nouvo-look-sales-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv"/);
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 BOM so Excel reads accents correctly
    const csv = new TextDecoder().decode(bytes); // (decoding drops the BOM)
    const [header] = csv.split("\r\n");
    expect(header).toContain("Sold date,Order,Source,Order status,Payment method,Placed,Paid,Completed,Customer name");
    expect(csv).toContain('"Robe ""Été"", fleurie"');
    expect(csv).toContain('"Anaïs; Dupont"');
    expect(csv).toContain('"Line 1\nLine 2"');
    expect(csv).toContain("'=HYPERLINK(evil)"); // formula neutralised
    expect(csv).toContain(",5712 3456,");
    expect(csv).toContain(",-20.3,57.5,");
    expect(csv.trim().split("\r\n")).toHaveLength(2);
  });

  it("is admin-only", async () => {
    expect((await exportRoute.GET(makeRequest("/api/v1/admin/sales/export"), noCtx)).status).toBe(401);
  });
});
