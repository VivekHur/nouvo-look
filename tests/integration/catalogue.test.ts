import { beforeEach, describe, expect, it } from "vitest";
import * as categoriesRoute from "@/app/api/v1/admin/categories/route";
import * as categoryRoute from "@/app/api/v1/admin/categories/[id]/route";
import * as productsRoute from "@/app/api/v1/admin/products/route";
import * as productRoute from "@/app/api/v1/admin/products/[id]/route";
import * as imagesRoute from "@/app/api/v1/admin/products/[id]/images/route";
import * as imageRoute from "@/app/api/v1/admin/products/[id]/images/[imageId]/route";
import * as actionsRoute from "@/app/api/v1/admin/products/[id]/actions/route";
import * as settingsRoute from "@/app/api/v1/admin/settings/route";
import * as qrRoute from "@/app/api/v1/admin/settings/payment-qr/route";
import { GET as mediaRoute } from "@/app/media/[...key]/route";
import { prisma } from "@/server/db";
import { storage } from "@/server/storage";
import { adminHeaders, ctx, makeRequest, noCtx, photoForm, resetDb, testJpeg } from "../helpers";

let H: Record<string, string>;
let categoryId: string;

beforeEach(async () => {
  await resetDb();
  H = await adminHeaders();
  const res = await categoriesRoute.POST(
    makeRequest("/api/v1/admin/categories", {
      method: "POST",
      headers: H,
      body: { nameEn: "Dresses", nameFr: "Robes", measurementFields: ["bust", "length"] },
    }),
    noCtx,
  );
  categoryId = (await res.json()).id;
});

const validProduct = () => ({
  titleEn: "Floral dress",
  descriptionEn: "Pretty",
  categoryId,
  letterSizes: ["M"],
  condition: "LIKE_NEW",
  price: 450,
});

async function create(body: Record<string, unknown> = validProduct()) {
  const res = await productsRoute.POST(makeRequest("/api/v1/admin/products", { method: "POST", headers: H, body }), noCtx);
  return { res, data: await res.json() };
}

async function upload(id: string, data?: Buffer) {
  return imagesRoute.POST(
    makeRequest(`/api/v1/admin/products/${id}/images`, { method: "POST", headers: H, form: photoForm(data ?? (await testJpeg())) }),
    ctx({ id }),
  );
}

const act = (id: string, action: string) =>
  actionsRoute.POST(makeRequest(`/x`, { method: "POST", headers: H, body: { action } }), ctx({ id }));

const patch = (id: string, body: unknown) => productRoute.PATCH(makeRequest(`/x`, { method: "PATCH", headers: H, body }), ctx({ id }));

describe("products", () => {
  it("creates a draft, computing price on the server and keeping only the category's measurements", async () => {
    const { res, data } = await create({
      ...validProduct(),
      letterSizes: ["M", "S"],
      measurements: { bust: 88.3, waist: 70 },
      discountType: "PERCENT",
      discountValue: 15,
    });
    expect(res.status).toBe(201);
    expect(data.status).toBe("DRAFT");
    expect(data.letterSizes).toEqual(["S", "M"]);
    expect(data.measurements).toEqual({ bust: 88.5 });
    expect(data.pricing).toEqual({ originalPrice: 450, finalPrice: 382, discountAmount: 68, onSale: true });
    expect(data.publishProblems).toEqual(["Add at least one photo"]);
  });

  it("rejects invalid input", async () => {
    const bad = [
      { ...validProduct(), letterSizes: ["XS", "M"] },
      { ...validProduct(), euSizes: [36, 40] },
      { ...validProduct(), price: -5 },
      { ...validProduct(), price: 12.5 },
      { ...validProduct(), condition: "BROKEN" },
      { ...validProduct(), discountType: "SALE_PRICE", discountValue: 500 },
      { ...validProduct(), discountType: "PERCENT", discountValue: 95 },
      { ...validProduct(), categoryId: "does-not-exist" },
    ];
    for (const body of bad) expect((await create(body)).res.status, JSON.stringify(body)).toBe(422);
  });

  it("can't be put on sale until complete, then can", async () => {
    const { data } = await create({ titleEn: "", price: 0 });
    const blocked = await act(data.id, "publish");
    expect(blocked.status).toBe(422);
    const { error } = await blocked.json();
    expect(error.details).toEqual(
      expect.arrayContaining(["Add an English title", "Choose a category", "Set a price", "Add at least one photo"]),
    );

    await patch(data.id, validProduct());
    expect((await upload(data.id)).status).toBe(201);
    const ok = await act(data.id, "publish");
    expect(ok.status).toBe(200);
    const published = await ok.json();
    expect(published.status).toBe("AVAILABLE");
    expect(published.publishedAt).toBeTruthy();
  });

  it("an item on sale must stay complete when edited", async () => {
    const { data } = await create();
    await upload(data.id);
    await act(data.id, "publish");
    expect((await patch(data.id, { titleEn: "" })).status).toBe(422);
    expect((await patch(data.id, { letterSizes: [] })).status).toBe(422);
    const ok = await patch(data.id, { price: 999 });
    expect((await ok.json()).price).toBe(999);
  });

  it("hide and put back on sale", async () => {
    const { data } = await create();
    await upload(data.id);
    expect((await act(data.id, "hide")).status).toBe(409); // drafts can't be hidden
    await act(data.id, "publish");
    expect((await (await act(data.id, "hide")).json()).status).toBe("HIDDEN");
    expect((await (await act(data.id, "unhide")).json()).status).toBe("AVAILABLE");
  });

  it("soft-deletes products", async () => {
    const { data } = await create();
    const res = await productRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: data.id }));
    expect(res.status).toBe(204);
    expect((await prisma.product.findUnique({ where: { id: data.id } }))?.deletedAt).toBeTruthy();
    const get = await productRoute.GET(makeRequest("/x", { headers: H }), ctx({ id: data.id }));
    expect(get.status).toBe(404);
  });

  it("lists with filters and search", async () => {
    await create({ ...validProduct(), titleEn: "Red dress", brand: "Zara" });
    await create({ ...validProduct(), titleEn: "Blue top" });
    const list = async (qs: string) =>
      (await (await productsRoute.GET(makeRequest(`/api/v1/admin/products?${qs}`, { headers: H }), noCtx)).json()) as {
        total: number;
      };
    expect((await list("")).total).toBe(2);
    expect((await list("q=zara")).total).toBe(1);
    expect((await list("q=blue")).total).toBe(1);
    expect((await list("status=AVAILABLE")).total).toBe(0);
  });

  it("is admin-only", async () => {
    const res = await productsRoute.GET(makeRequest("/api/v1/admin/products"), noCtx);
    expect(res.status).toBe(401);
  });
});

describe("product photos", () => {
  it("uploads, serves, reorders and deletes photos", async () => {
    const { data } = await create();
    const a = await (await upload(data.id, await testJpeg("#ff0000"))).json();
    const b = await (await upload(data.id, await testJpeg("#0000ff"))).json();
    expect(a.url).toMatch(/^\/media\/products\/.+-lg\.webp$/);

    const served = await mediaRoute(makeRequest(a.url), { params: Promise.resolve({ key: a.url.replace("/media/", "").split("/") }) });
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/webp");
    expect(served.headers.get("cache-control")).toContain("immutable");

    const reorder = await imagesRoute.PUT(
      makeRequest("/x", { method: "PUT", headers: H, body: { imageIds: [b.id, a.id] } }),
      ctx({ id: data.id }),
    );
    expect((await reorder.json()).images.map((i: { id: string }) => i.id)).toEqual([b.id, a.id]);

    const bad = await imagesRoute.PUT(makeRequest("/x", { method: "PUT", headers: H, body: { imageIds: [a.id] } }), ctx({ id: data.id }));
    expect(bad.status).toBe(422);

    const del = await imageRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: data.id, imageId: a.id }));
    expect(del.status).toBe(204);
    expect(await storage().get(a.url.replace("/media/", ""))).toBeNull();
  });

  it("rejects non-image uploads", async () => {
    const { data } = await create();
    const res = await imagesRoute.POST(
      makeRequest("/x", { method: "POST", headers: H, form: photoForm(Buffer.from("not an image"), "x.jpg") }),
      ctx({ id: data.id }),
    );
    expect(res.status).toBe(422);
  });

  it("an item on sale keeps at least one photo", async () => {
    const { data } = await create();
    const img = await (await upload(data.id)).json();
    await act(data.id, "publish");
    const res = await imageRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: data.id, imageId: img.id }));
    expect(res.status).toBe(422);
  });

  it("the media route refuses path tricks", async () => {
    const res = await mediaRoute(makeRequest("/media/x"), { params: Promise.resolve({ key: ["..", "..", "etc", "passwd"] }) });
    expect(res.status).toBe(404);
  });
});

describe("categories", () => {
  it("creates with a slug, updates, and refuses to delete a category in use", async () => {
    const cats = await (await categoriesRoute.GET(makeRequest("/x", { headers: H }), noCtx)).json();
    expect(cats.items[0]).toMatchObject({ slug: "dresses", productCount: 0 });

    const upd = await categoryRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body: { nameEn: "Summer dresses" } }), ctx({ id: categoryId }));
    expect((await upd.json()).slug).toBe("summer-dresses");

    await create();
    const del = await categoryRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: categoryId }));
    expect(del.status).toBe(409);
  });

  it("deletes an unused category", async () => {
    const del = await categoryRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), ctx({ id: categoryId }));
    expect(del.status).toBe(204);
  });
});

describe("settings", () => {
  it("has defaults (Rs 100 delivery, 2 days) and can be changed", async () => {
    const s = await (await settingsRoute.GET(makeRequest("/x", { headers: H }), noCtx)).json();
    expect(s).toMatchObject({ deliveryFee: 100, soldVisibleDays: 2, paymentQrUrl: null });
    const upd = await settingsRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body: { deliveryFee: 150, soldVisibleDays: 5 } }), noCtx);
    expect(await upd.json()).toMatchObject({ deliveryFee: 150, soldVisibleDays: 5 });
    const bad = await settingsRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body: { deliveryFee: -1 } }), noCtx);
    expect(bad.status).toBe(422);
  });

  it("uploads, replaces and removes the payment QR code", async () => {
    const first = await (await qrRoute.POST(makeRequest("/x", { method: "POST", headers: H, form: photoForm(await testJpeg()) }), noCtx)).json();
    expect(first.paymentQrUrl).toMatch(/^\/media\/settings\/payment-qr-.+\.png$/);
    const second = await (await qrRoute.POST(makeRequest("/x", { method: "POST", headers: H, form: photoForm(await testJpeg("#000")) }), noCtx)).json();
    expect(second.paymentQrUrl).not.toBe(first.paymentQrUrl);
    expect(await storage().get(first.paymentQrUrl.replace("/media/", ""))).toBeNull(); // old file removed
    const removed = await (await qrRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: H }), noCtx)).json();
    expect(removed.paymentQrUrl).toBeNull();
  });
});
