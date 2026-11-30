import { beforeEach, describe, expect, it } from "vitest";
import { GET as productsApi } from "@/app/api/v1/products/route";
import { GET as productApi } from "@/app/api/v1/products/[slug]/route";
import { GET as categoriesApi } from "@/app/api/v1/categories/route";
import { prisma } from "@/server/db";
import { getShopProduct, listShopProducts, parseShopQuery, SHOP_PAGE_SIZE } from "@/server/services/shop";
import type { Prisma } from "@/generated/prisma/client";
import { ctx, makeRequest, noCtx, resetDb } from "../helpers";

const DAY = 86_400_000;
let dresses: string;
let tops: string;
let n = 0;

async function product(over: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  n++;
  return prisma.product.create({
    data: {
      slug: `item-${n}`,
      titleEn: `Item ${n}`,
      descriptionEn: "Desc",
      categoryId: dresses,
      letterSizes: ["M"],
      condition: "GOOD",
      price: 500,
      status: "AVAILABLE",
      publishedAt: new Date(Date.now() - n * 1000),
      ...over,
    },
  });
}

const list = (params: Record<string, string> = {}, locale: "en" | "fr" = "en") => listShopProducts(parseShopQuery(params), locale);
const slugs = async (params: Record<string, string> = {}) => (await list(params)).items.map((i) => i.slug);

beforeEach(async () => {
  await resetDb();
  n = 0;
  await prisma.setting.create({ data: { id: 1, soldVisibleDays: 2 } });
  dresses = (await prisma.category.create({ data: { slug: "dresses", nameEn: "Dresses", nameFr: "Robes", measurementFields: ["bust", "length"] } })).id;
  tops = (await prisma.category.create({ data: { slug: "tops", nameEn: "Tops", nameFr: "Hauts", measurementFields: [] } })).id;
});

describe("what customers can see", () => {
  it("shows items on sale, reserved, and sold within the last N days only", async () => {
    await product({ slug: "available" });
    await product({ slug: "reserved", status: "RESERVED" });
    await product({ slug: "sold-yesterday", status: "SOLD", soldAt: new Date(Date.now() - 1 * DAY) });
    await product({ slug: "sold-3-days-ago", status: "SOLD", soldAt: new Date(Date.now() - 3 * DAY) });
    await product({ slug: "draft", status: "DRAFT" });
    await product({ slug: "hidden", status: "HIDDEN" });
    await product({ slug: "deleted", deletedAt: new Date() });

    expect((await slugs()).sort()).toEqual(["available", "reserved", "sold-yesterday"]);
    const statuses = Object.fromEntries((await list()).items.map((i) => [i.slug, i.status]));
    expect(statuses).toEqual({ available: "AVAILABLE", reserved: "RESERVED", "sold-yesterday": "SOLD" });
  });

  it("follows the 'days sold items stay visible' setting", async () => {
    await product({ slug: "sold", status: "SOLD", soldAt: new Date(Date.now() - 3 * DAY) });
    expect(await slugs()).toEqual([]);
    await prisma.setting.update({ where: { id: 1 }, data: { soldVisibleDays: 5 } });
    expect(await slugs()).toEqual(["sold"]);
    await prisma.setting.update({ where: { id: 1 }, data: { soldVisibleDays: 0 } });
    expect(await slugs()).toEqual([]);
  });

  it("product page: visible items only", async () => {
    await product({ slug: "ok" });
    await product({ slug: "draft", status: "DRAFT" });
    expect(await getShopProduct("ok", "en")).not.toBeNull();
    expect(await getShopProduct("draft", "en")).toBeNull();
    expect((await productApi(makeRequest("/api/v1/products/draft"), ctx({ slug: "draft" }))).status).toBe(404);
  });
});

describe("filters", () => {
  it("category", async () => {
    await product({ slug: "d" });
    await product({ slug: "t", categoryId: tops });
    expect(await slugs({ category: "tops" })).toEqual(["t"]);
  });

  it("sizes: a piece matches if any of its letter or EU sizes match", async () => {
    await product({ slug: "s-m", letterSizes: ["S", "M"], euSizes: [] });
    await product({ slug: "l", letterSizes: ["L"], euSizes: [] });
    await product({ slug: "eu38", letterSizes: [], euSizes: [38] });
    await product({ slug: "eu42", letterSizes: [], euSizes: [42] });
    expect((await slugs({ size: "S" })).sort()).toEqual(["s-m"]);
    expect((await slugs({ size: "M,L" })).sort()).toEqual(["l", "s-m"]);
    expect((await slugs({ eu: "38" })).sort()).toEqual(["eu38"]);
    expect((await slugs({ size: "L", eu: "38" })).sort()).toEqual(["eu38", "l"]);
  });

  it("condition", async () => {
    await product({ slug: "new", condition: "NEW_WITH_TAGS" });
    await product({ slug: "fair", condition: "FAIR" });
    expect(await slugs({ condition: "NEW_WITH_TAGS" })).toEqual(["new"]);
  });

  it("price range and 'on sale' use the current (discounted) price", async () => {
    await product({ slug: "full-600", price: 600 });
    await product({ slug: "600-to-400", price: 600, discountType: "SALE_PRICE", discountValue: 400 });
    await product({ slug: "expired-sale", price: 600, discountType: "PERCENT", discountValue: 50, discountEndsAt: new Date(Date.now() - DAY) });
    await product({ slug: "future-sale", price: 600, discountType: "PERCENT", discountValue: 50, discountStartsAt: new Date(Date.now() + DAY) });
    expect(await slugs({ max: "450" })).toEqual(["600-to-400"]);
    expect((await slugs({ min: "500" })).sort()).toEqual(["expired-sale", "full-600", "future-sale"]);
    expect(await slugs({ sale: "1" })).toEqual(["600-to-400"]);
  });

  it("search matches English and French titles, brand and category, all words", async () => {
    await product({ slug: "a", titleEn: "Floral wrap dress", titleFr: "Robe portefeuille fleurie", brand: "Zara" });
    await product({ slug: "b", titleEn: "Denim jacket", categoryId: tops });
    expect(await slugs({ q: "floral" })).toEqual(["a"]);
    expect(await slugs({ q: "fleurie" })).toEqual(["a"]);
    expect(await slugs({ q: "zara" })).toEqual(["a"]);
    expect(await slugs({ q: "hauts" })).toEqual(["b"]);
    expect(await slugs({ q: "floral zara" })).toEqual(["a"]);
    expect(await slugs({ q: "floral denim" })).toEqual([]);
  });

  it("ignores invalid filter values instead of failing", async () => {
    await product({ slug: "x" });
    expect(await slugs({ size: "XXL", eu: "abc", min: "-5", sort: "weird", page: "0" })).toEqual(["x"]);
  });
});

describe("sorting and paging", () => {
  it("sorts by newest and by current price", async () => {
    await product({ slug: "old-cheap", price: 200, publishedAt: new Date(Date.now() - 3 * DAY) });
    await product({ slug: "new-expensive", price: 900, publishedAt: new Date() });
    await product({ slug: "mid-discounted", price: 1000, discountType: "PERCENT", discountValue: 50, publishedAt: new Date(Date.now() - DAY) });
    expect(await slugs()).toEqual(["new-expensive", "mid-discounted", "old-cheap"]);
    expect(await slugs({ sort: "price_asc" })).toEqual(["old-cheap", "mid-discounted", "new-expensive"]);
    expect(await slugs({ sort: "price_desc" })).toEqual(["new-expensive", "mid-discounted", "old-cheap"]);
  });

  it("pages of 24", async () => {
    for (let i = 0; i < SHOP_PAGE_SIZE + 3; i++) await product();
    const p1 = await list();
    const p2 = await list({ page: "2" });
    expect(p1).toMatchObject({ total: 27, hasMore: true });
    expect(p1.items).toHaveLength(24);
    expect(p2.items).toHaveLength(3);
    expect(p2.hasMore).toBe(false);
  });
});

describe("languages", () => {
  it("French shows French text, falling back to English when empty", async () => {
    await product({ slug: "fr", titleEn: "Dress", titleFr: "Robe", descriptionEn: "Nice", descriptionFr: "Jolie" });
    await product({ slug: "en-only", titleEn: "Skirt", titleFr: null, descriptionFr: "" });
    const fr = await list({}, "fr");
    expect(Object.fromEntries(fr.items.map((i) => [i.slug, i.title]))).toEqual({ fr: "Robe", "en-only": "Skirt" });
    expect(fr.items[0].category?.name).toBe("Robes");
    const detail = await getShopProduct("en-only", "fr");
    expect(detail?.description).toBe("Desc");
  });

  it("product detail lists measurements in the category's order, only filled ones", async () => {
    await product({ slug: "m", measurements: { length: 100, bust: 88, hips: 95 } });
    const p = await getShopProduct("m", "en");
    expect(p?.measurements).toEqual([
      { key: "bust", cm: 88 },
      { key: "length", cm: 100 },
    ]);
  });
});

describe("public API", () => {
  it("lists products and picks the language from ?locale or Accept-Language", async () => {
    await product({ slug: "a", titleEn: "Dress", titleFr: "Robe", price: 450, discountType: "PERCENT", discountValue: 15 });
    const en = await (await productsApi(makeRequest("/api/v1/products"), noCtx)).json();
    expect(en.items[0]).toMatchObject({ title: "Dress", status: "AVAILABLE", pricing: { finalPrice: 382 }, discountPercent: 15 });
    const fr1 = await (await productsApi(makeRequest("/api/v1/products?locale=fr"), noCtx)).json();
    const fr2 = await (await productsApi(makeRequest("/api/v1/products", { headers: { "accept-language": "fr-MU,fr;q=0.9" } }), noCtx)).json();
    expect(fr1.items[0].title).toBe("Robe");
    expect(fr2.items[0].title).toBe("Robe");
  });

  it("categories: active only, with visible item counts", async () => {
    await product();
    await product({ status: "DRAFT" });
    await prisma.category.create({ data: { slug: "old", nameEn: "Old", nameFr: "Vieux", active: false } });
    const res = await (await categoriesApi(makeRequest("/api/v1/categories?locale=fr"), noCtx)).json();
    expect(res.items).toEqual([
      { slug: "dresses", name: "Robes", count: 1 },
      { slug: "tops", name: "Hauts", count: 0 },
    ]);
  });
});
