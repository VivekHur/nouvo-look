import { beforeEach, describe, expect, it } from "vitest";
import * as sellRoute from "@/app/api/v1/admin/products/[id]/sell/route";
import * as actionsRoute from "@/app/api/v1/admin/products/[id]/actions/route";
import * as productRoute from "@/app/api/v1/admin/products/[id]/route";
import * as batchesRoute from "@/app/api/v1/admin/batches/route";
import * as batchRoute from "@/app/api/v1/admin/batches/[id]/route";
import * as batchPhotosRoute from "@/app/api/v1/admin/batches/[id]/photos/route";
import { prisma } from "@/server/db";
import { storage } from "@/server/storage";
import { addProductPhoto } from "@/server/services/products";
import { copySnapshotPhoto, snapshotFields, snapshotInclude } from "@/server/services/snapshot";
import { computeOrderTotals, computePrice } from "@/lib/pricing";
import { todayMu } from "@/lib/dates";
import { adminHeaders, ctx, makeRequest, noCtx, photoForm, resetDb, testJpeg } from "../helpers";

let H: Record<string, string>;
let categoryId: string;

beforeEach(async () => {
  await resetDb();
  H = await adminHeaders();
  categoryId = (await prisma.category.create({ data: { slug: "tops", nameEn: "Tops", nameFr: "Hauts", measurementFields: ["bust"] } })).id;
});

/** A product that is on sale, with one photo. */
async function availableProduct(over: Partial<{ price: number; discountType: "NONE" | "PERCENT" | "SALE_PRICE"; discountValue: number | null }> = {}) {
  const p = await prisma.product.create({
    data: {
      slug: `p-${Math.random().toString(36).slice(2)}`,
      titleEn: "Silk top",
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

/**
 * A website order reserving the given products (checkout itself arrives in phase 4;
 * this builds the same rows directly).
 */
async function reserveInOrder(productIds: string[], deliveryFee = 100) {
  const products = await prisma.product.findMany({ where: { id: { in: productIds } }, include: snapshotInclude });
  const items = await Promise.all(
    products.map(async (p) => snapshotFields(p, computePrice(p), await copySnapshotPhoto(p))),
  );
  await prisma.product.updateMany({ where: { id: { in: productIds } }, data: { status: "RESERVED" } });
  return prisma.order.create({
    data: {
      paymentMethod: "QR",
      customerName: "Lea",
      phone: "57000000",
      email: "lea@example.com",
      ...computeOrderTotals(items, deliveryFee),
      items: { create: items },
    },
    include: { items: true },
  });
}

const sell = (id: string, body: unknown = {}) => sellRoute.POST(makeRequest("/x", { method: "POST", headers: H, body }), ctx({ id }));
const act = (id: string, action: string) => actionsRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { action } }), ctx({ id }));

describe("offline sale (sold outside the website)", () => {
  it("records a completed OFFLINE order with a full snapshot and a copied photo", async () => {
    const p = await availableProduct({ discountType: "PERCENT", discountValue: 10 });
    const res = await sell(p.id, { customerName: "Marie", phone: "5711 2233", paymentMethod: "CASH", deliveryFee: 50 });
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("SOLD");

    const order = await prisma.order.findFirstOrThrow({ include: { items: true } });
    expect(order).toMatchObject({
      source: "OFFLINE",
      status: "COMPLETED",
      paymentMethod: "CASH",
      customerName: "Marie",
      subtotal: 450,
      discountTotal: 50,
      deliveryFee: 50,
      total: 500,
    });
    expect(order.paidAt).toBeTruthy();
    expect(order.completedAt).toBeTruthy();
    const item = order.items[0];
    expect(item).toMatchObject({ state: "SOLD", titleEn: "Silk top", categoryName: "Tops", originalPrice: 500, discountAmount: 50, finalPrice: 450 });
    expect(item.imageKey).toMatch(/^snapshots\//);
    expect(await storage().get(item.imageKey!)).not.toBeNull();
  });

  it("history survives editing and deleting the product", async () => {
    const p = await availableProduct();
    await sell(p.id, { customerName: "Marie", paymentMethod: "QR", finalPrice: 400 });
    await prisma.product.update({ where: { id: p.id }, data: { titleEn: "Renamed", price: 9999 } });
    await prisma.productImage.deleteMany({ where: { productId: p.id } });
    await prisma.product.delete({ where: { id: p.id } }); // even a hard delete
    const item = await prisma.orderItem.findFirstOrThrow();
    expect(item).toMatchObject({ productId: null, titleEn: "Silk top", originalPrice: 500, finalPrice: 400, discountAmount: 100 });
    expect(await storage().get(item.imageKey!)).not.toBeNull();
  });

  it("accepts a past sale date but not a future one, and not above the listed price", async () => {
    const p = await availableProduct();
    expect((await sell(p.id, { customerName: "A", paymentMethod: "CASH", soldOn: "2099-01-01" })).status).toBe(422);
    expect((await sell(p.id, { customerName: "A", paymentMethod: "CASH", finalPrice: 501 })).status).toBe(422);
    expect((await sell(p.id, { paymentMethod: "CASH" })).status).toBe(422);
    const ok = await sell(p.id, { customerName: "A", paymentMethod: "CASH", soldOn: "2026-01-15" });
    expect(ok.status).toBe(200);
    const order = await prisma.order.findFirstOrThrow();
    expect(order.completedAt!.toISOString()).toBe("2026-01-15T08:00:00.000Z"); // midday Mauritius time
    expect(todayMu() >= "2026-01-15").toBe(true);
  });

  it("two simultaneous sales of the same item: only one succeeds", async () => {
    const p = await availableProduct();
    const results = await Promise.all([
      sell(p.id, { customerName: "A", paymentMethod: "CASH" }),
      sell(p.id, { customerName: "B", paymentMethod: "CASH" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.order.count()).toBe(1);
  });

  it("sold items can't be sold, hidden, published or released again", async () => {
    const p = await availableProduct();
    await sell(p.id, { customerName: "A", paymentMethod: "CASH" });
    expect((await sell(p.id, { customerName: "B", paymentMethod: "CASH" })).status).toBe(409);
    for (const a of ["hide", "publish", "release"]) expect((await act(p.id, a)).status).toBe(409);
  });
});

describe("reserved items", () => {
  it("mark as sold: product SOLD and its order item SOLD", async () => {
    const p = await availableProduct();
    const order = await reserveInOrder([p.id]);
    const res = await sell(p.id);
    expect((await res.json()).status).toBe("SOLD");
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item.state).toBe("SOLD");
    expect(item.soldAt).toBeTruthy();
  });

  it("release: item back on sale, removed from the order, totals recalculated, delivery fee unchanged", async () => {
    const a = await availableProduct({ price: 500 });
    const b = await availableProduct({ price: 300, discountType: "SALE_PRICE", discountValue: 250 });
    const order = await reserveInOrder([a.id, b.id], 100);
    expect(order).toMatchObject({ subtotal: 750, discountTotal: 50, deliveryFee: 100, total: 850 });

    await prisma.setting.upsert({ where: { id: 1 }, update: { deliveryFee: 175 }, create: { id: 1, deliveryFee: 175 } });

    const res = await act(b.id, "release");
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("AVAILABLE");

    const after = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
    expect(after).toMatchObject({ subtotal: 500, discountTotal: 0, deliveryFee: 100, total: 600 });
    expect(after.items.find((i) => i.productId === b.id)?.state).toBe("RELEASED");
  });

  it("won't release the only item of an order (cancel the order instead)", async () => {
    const p = await availableProduct();
    await reserveInOrder([p.id]);
    const res = await act(p.id, "release");
    expect(res.status).toBe(409);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("RESERVED");
  });

  it("reserved items can't be deleted", async () => {
    const p = await availableProduct();
    await reserveInOrder([p.id]);
    const res = await productRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: p.id }));
    expect(res.status).toBe(409);
  });
});

describe("batches", () => {
  it("bulk upload: each photo becomes a draft pre-filled with the batch defaults", async () => {
    const created = await batchesRoute.POST(
      makeRequest("/x", {
        method: "POST",
        headers: H,
        body: {
          name: "December drop",
          defaultCategoryId: categoryId,
          defaultLetterSizes: ["S", "M"],
          defaultEuSizes: [38],
          defaultPrice: 300,
          defaultDiscountType: "PERCENT",
          defaultDiscountValue: 10,
        },
      }),
      noCtx,
    );
    expect(created.status).toBe(201);
    const batch = await created.json();

    const res = await batchPhotosRoute.POST(
      makeRequest("/x", { method: "POST", headers: H, form: photoForm(await testJpeg()) }),
      ctx({ id: batch.id }),
    );
    expect(res.status).toBe(201);
    const draft = await res.json();
    expect(draft).toMatchObject({
      status: "DRAFT",
      batchId: batch.id,
      categoryId,
      letterSizes: ["S", "M"],
      euSizes: [38],
      price: 300,
      discountType: "PERCENT",
      discountValue: 10,
      pricing: { finalPrice: 270 },
    });
    expect(draft.images).toHaveLength(1);
    expect(draft.publishProblems).toEqual(["Add an English title", "Add an English description", "Choose the condition"]);
  });

  it("a bad photo doesn't leave an empty draft behind", async () => {
    const batch = await (await batchesRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { name: "B" } }), noCtx)).json();
    const res = await batchPhotosRoute.POST(
      makeRequest("/x", { method: "POST", headers: H, form: photoForm(Buffer.from("nope"), "x.jpg") }),
      ctx({ id: batch.id }),
    );
    expect(res.status).toBe(422);
    expect(await prisma.product.count()).toBe(0);
  });

  it("deleting a batch keeps its products", async () => {
    const batch = await (await batchesRoute.POST(makeRequest("/x", { method: "POST", headers: H, body: { name: "B" } }), noCtx)).json();
    await batchPhotosRoute.POST(makeRequest("/x", { method: "POST", headers: H, form: photoForm(await testJpeg()) }), ctx({ id: batch.id }));
    const del = await batchRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: batch.id }));
    expect(del.status).toBe(204);
    const p = await prisma.product.findFirstOrThrow();
    expect(p.batchId).toBeNull();
  });

  it("validates batch defaults", async () => {
    const bad = [{ name: "" }, { name: "B", defaultLetterSizes: ["XS", "L"] }, { name: "B", defaultDiscountType: "PERCENT", defaultDiscountValue: 95 }];
    for (const body of bad) {
      const res = await batchesRoute.POST(makeRequest("/x", { method: "POST", headers: H, body }), noCtx);
      expect(res.status, JSON.stringify(body)).toBe(422);
    }
  });
});
