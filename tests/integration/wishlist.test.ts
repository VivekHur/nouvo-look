import { beforeEach, describe, expect, it } from "vitest";
import * as wishlistRoute from "@/app/api/v1/wishlist/route";
import * as itemsRoute from "@/app/api/v1/wishlist/items/route";
import * as itemRoute from "@/app/api/v1/wishlist/items/[productId]/route";
import * as similarRoute from "@/app/api/v1/products/[slug]/similar/route";
import * as productsRoute from "@/app/api/v1/products/route";
import * as settingsRoute from "@/app/api/v1/admin/settings/route";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { prisma } from "@/server/db";
import { MAX_WISHLIST_ITEMS } from "@/server/services/wishlist";
import { similarProducts } from "@/server/services/shop";
import { dashboardPeriods, monthByCategory, mostWished, salesSummary, slowMovers } from "@/server/services/dashboard";
import type { Prisma } from "@/generated/prisma/client";
import { adminHeaders, cookiesFrom, createUser, ctx, makeRequest, noCtx, resetDb } from "../helpers";

let tops: string;
let dresses: string;
let ip = 0;
const freshIp = () => ({ "x-forwarded-for": `172.20.${Math.floor(++ip / 250)}.${ip % 250}` });

async function product(over: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  return prisma.product.create({
    data: {
      slug: `p-${Math.random().toString(36).slice(2)}`,
      titleEn: "Linen top",
      descriptionEn: "Nice",
      categoryId: tops,
      letterSizes: ["M"],
      condition: "GOOD",
      price: 500,
      status: "AVAILABLE",
      publishedAt: new Date(Date.now() - 30 * 86_400_000),
      ...over,
    },
  });
}

const add = (productId: string, headers: Record<string, string>) =>
  itemsRoute.POST(makeRequest("/api/v1/wishlist/items", { method: "POST", body: { productId }, headers }), noCtx);

beforeEach(async () => {
  await resetDb();
  tops = (await prisma.category.create({ data: { slug: "tops", nameEn: "Tops", nameFr: "Hauts" } })).id;
  dresses = (await prisma.category.create({ data: { slug: "dresses", nameEn: "Dresses", nameFr: "Robes" } })).id;
});

describe("wishlist", () => {
  it("guest list by token: add, list, remove; adding twice keeps one", async () => {
    const a = await product();
    const b = await product({ titleEn: "Silk scarf" });
    const first = await (await add(a.id, { "x-auth-mode": "token" })).json();
    const token = first.wishlistToken as string;
    expect(token).toBeTruthy();
    await add(b.id, { "x-wishlist-token": token });
    await add(b.id, { "x-wishlist-token": token });

    const view = await (await wishlistRoute.GET(makeRequest("/x", { headers: { "x-wishlist-token": token } }), noCtx)).json();
    expect(view.count).toBe(2);
    expect(view.items[0].title).toBe("Silk scarf"); // newest saved first

    const after = await (await itemRoute.DELETE(makeRequest("/x", { method: "DELETE", headers: { "x-wishlist-token": token } }), ctx({ productId: b.id }))).json();
    expect(after.items.map((i: { id: string }) => i.id)).toEqual([a.id]);
  });

  it("website guest gets an httpOnly cookie", async () => {
    const a = await product();
    const res = await add(a.id, {});
    expect(cookiesFrom(res).nl_wish).toBeTruthy();
    expect(res.headers.getSetCookie().join(";")).toMatch(/HttpOnly/i);
  });

  it("refuses pieces the shop doesn't show, and cross-site requests", async () => {
    const hidden = await product({ status: "HIDDEN" });
    const deleted = await product({ deletedAt: new Date() });
    const draft = await product({ status: "DRAFT", publishedAt: null });
    for (const p of [hidden, deleted, draft]) expect((await add(p.id, { "x-auth-mode": "token" })).status).toBe(404);

    const ok = await product();
    expect((await add(ok.id, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("hides pieces that later disappear from the shop", async () => {
    const a = await product();
    const { wishlistToken: token } = await (await add(a.id, { "x-auth-mode": "token" })).json();
    await prisma.product.update({ where: { id: a.id }, data: { status: "HIDDEN" } });
    const view = await (await wishlistRoute.GET(makeRequest("/x", { headers: { "x-wishlist-token": token } }), noCtx)).json();
    expect(view.count).toBe(0);
  });

  it(`holds at most ${MAX_WISHLIST_ITEMS} pieces`, async () => {
    const first = await product();
    const { wishlistToken: token } = await (await add(first.id, { "x-auth-mode": "token" })).json();
    const w = await prisma.wishlist.findFirstOrThrow();
    const many = await Promise.all(Array.from({ length: MAX_WISHLIST_ITEMS - 1 }, () => product()));
    await prisma.wishlistItem.createMany({ data: many.map((p) => ({ wishlistId: w.id, productId: p.id })) });
    const extra = await product();
    expect((await add(extra.id, { "x-wishlist-token": token })).status).toBe(422);
  });

  it("login merges the guest list into the customer's account (no duplicates) and clears the cookie", async () => {
    const a = await product();
    const b = await product();
    const user = await createUser({ email: "ana@example.com", password: "ana-password-1" });
    const account = await prisma.wishlist.create({ data: { userId: user.id } });
    await prisma.wishlistItem.create({ data: { wishlistId: account.id, productId: a.id } });

    const cookie = cookiesFrom(await add(a.id, {})).nl_wish;
    await add(b.id, { cookie: `nl_wish=${cookie}` });

    const res = await loginRoute(
      makeRequest("/x", { method: "POST", headers: freshIp(), cookies: { nl_wish: cookie }, body: { email: "ana@example.com", password: "ana-password-1" } }),
      noCtx,
    );
    expect(res.status).toBe(200);
    expect(cookiesFrom(res).nl_wish).toBe("");
    const ids = (await prisma.wishlistItem.findMany({ where: { wishlistId: account.id } })).map((i) => i.productId).sort();
    expect(ids).toEqual([a.id, b.id].sort());
  });
});

describe("similar pieces", () => {
  it("same category and shared sizes first, never the piece itself or unavailable ones", async () => {
    const me = await product({ letterSizes: ["S", "M"] });
    const sameSize = await product({ letterSizes: ["M"], publishedAt: new Date(Date.now() - 50 * 86_400_000) });
    const otherSize = await product({ letterSizes: ["XL"] });
    await product({ status: "RESERVED" });
    await product({ status: "HIDDEN" });
    const dress = await product({ categoryId: dresses });

    const items = await similarProducts({ id: me.id, category: { slug: "tops" }, letterSizes: ["S", "M"], euSizes: [] }, "en");
    expect(items.map((i) => i.id)).toEqual([sameSize.id, otherSize.id, dress.id]); // topped up from other categories
  });

  it("API returns 404 for unknown products", async () => {
    const res = await similarRoute.GET(makeRequest("/x"), ctx({ slug: "nope" }));
    expect(res.status).toBe(404);
  });
});

describe("New badge", () => {
  it("marks pieces published within newBadgeDays; 0 turns it off", async () => {
    await product({ titleEn: "Fresh", publishedAt: new Date(Date.now() - 2 * 86_400_000) });
    await product({ titleEn: "Older", publishedAt: new Date(Date.now() - 9 * 86_400_000) });
    await product({ titleEn: "Reserved fresh", status: "RESERVED", publishedAt: new Date() });
    const list = async () => {
      const body = await (await productsRoute.GET(makeRequest("/api/v1/products"), noCtx)).json();
      return Object.fromEntries(body.items.map((i: { title: string; isNew: boolean }) => [i.title, i.isNew]));
    };
    expect(await list()).toEqual({ Fresh: true, Older: false, "Reserved fresh": false });

    const headers = await adminHeaders();
    const set = (newBadgeDays: number) => settingsRoute.PATCH(makeRequest("/x", { method: "PATCH", headers, body: { newBadgeDays } }), noCtx);
    expect((await set(61)).status).toBe(422);
    expect((await set(10)).status).toBe(200);
    expect((await list()).Older).toBe(true);
    expect((await set(0)).status).toBe(200);
    expect(Object.values(await list()).some(Boolean)).toBe(false);
  });
});

describe("dashboard", () => {
  it("periods use Mauritius days, Monday weeks, and cap last month's day", () => {
    // Sunday 31 March 2030, 22:00 UTC = Monday 1 April 02:00 in Mauritius
    expect(dashboardPeriods(new Date("2030-03-31T22:00:00Z"))).toMatchObject({ today: "2030-04-01", weekStart: "2030-04-01", monthStart: "2030-04-01" });
    expect(dashboardPeriods(new Date("2030-03-31T10:00:00Z"))).toMatchObject({
      today: "2030-03-31",
      weekStart: "2030-03-25",
      lastMonthStart: "2030-02-01",
      lastMonthEnd: "2030-02-28",
      lastMonthSameDay: "2030-02-28",
    });
  });

  async function sold(at: Date, price: number, categoryName: string) {
    const p = await product({ status: "SOLD", soldAt: at });
    await prisma.order.create({
      data: {
        source: "OFFLINE",
        status: "COMPLETED",
        customerName: "X",
        paymentMethod: "CASH",
        deliveryFee: 0,
        subtotal: price,
        discountTotal: 0,
        total: price,
        placedAt: at,
        items: {
          create: {
            productId: p.id,
            state: "SOLD",
            soldAt: at,
            titleEn: "t",
            categoryName,
            condition: "GOOD",
            originalPrice: price,
            discountAmount: 0,
            finalPrice: price,
          },
        },
      },
    });
  }

  it("sales summary, by category, slow movers and most wished-for", async () => {
    const now = new Date("2030-03-20T08:00:00Z"); // Wednesday
    await sold(new Date("2030-03-20T05:00:00Z"), 300, "Tops"); // today
    await sold(new Date("2030-03-18T05:00:00Z"), 200, "Dresses"); // Monday
    await sold(new Date("2030-03-05T05:00:00Z"), 500, "Tops"); // this month
    await sold(new Date("2030-02-10T05:00:00Z"), 400, "Tops"); // last month, before the 20th
    await sold(new Date("2030-02-25T05:00:00Z"), 100, "Tops"); // last month, after the 20th

    const s = await salesSummary(now);
    expect(s.today).toEqual({ total: 300, items: 1 });
    expect(s.week).toEqual({ total: 500, items: 2 });
    expect(s.month).toEqual({ total: 1000, items: 3 });
    expect(s.lastMonthToDate.total).toBe(400);
    expect(s.lastMonth.total).toBe(500);
    expect(s.changePercent).toBe(150);

    expect(await monthByCategory(now)).toEqual([
      { name: "Tops", revenue: 800, items: 2 },
      { name: "Dresses", revenue: 200, items: 1 },
    ]);

    const old = await product({ titleEn: "Old coat", publishedAt: new Date(now.getTime() - 90 * 86_400_000) });
    await product({ titleEn: "Recent", publishedAt: new Date(now.getTime() - 10 * 86_400_000) });
    const slow = await slowMovers(now);
    expect(slow.total).toBe(1);
    expect(slow.items[0]).toMatchObject({ id: old.id, days: 90 });

    const w1 = await prisma.wishlist.create({ data: { guestToken: "a" } });
    const w2 = await prisma.wishlist.create({ data: { guestToken: "b" } });
    const fav = await product({ titleEn: "Fav" });
    const reserved = await product({ titleEn: "Gone", status: "RESERVED" });
    await prisma.wishlistItem.createMany({
      data: [
        { wishlistId: w1.id, productId: fav.id },
        { wishlistId: w2.id, productId: fav.id },
        { wishlistId: w1.id, productId: old.id },
        { wishlistId: w1.id, productId: reserved.id },
        { wishlistId: w2.id, productId: reserved.id },
      ],
    });
    expect((await mostWished()).map((w) => [w.title, w.saves])).toEqual([
      ["Fav", 2],
      ["Old coat", 1],
    ]);
  });
});
