import { prisma } from "@/server/db";
import { mediaUrl } from "@/server/storage";
import { computePrice } from "@/lib/pricing";
import { todayMu } from "@/lib/dates";
import { listSales, salesByCategory } from "./sales";

/**
 * Numbers for the admin home page. Periods are Mauritius calendar days; weeks
 * start on Monday.
 */

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export function dashboardPeriods(now = new Date()) {
  const today = todayMu(now);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const weekStart = addDays(today, -((dow + 6) % 7));
  const monthStart = `${today.slice(0, 8)}01`;
  const lastMonthEnd = addDays(monthStart, -1);
  const lastMonthStart = `${lastMonthEnd.slice(0, 8)}01`;
  // Same day of last month, capped at its last day (e.g. 31 March → 28/29 February).
  const lastMonthSameDay = `${lastMonthEnd.slice(0, 8)}${String(Math.min(Number(today.slice(8)), Number(lastMonthEnd.slice(8)))).padStart(2, "0")}`;
  return { today, weekStart, monthStart, lastMonthStart, lastMonthEnd, lastMonthSameDay };
}

export async function salesSummary(now = new Date()) {
  const p = dashboardPeriods(now);
  const [today, week, month, lastMonthToDate, lastMonth] = await Promise.all(
    [
      { from: p.today, to: p.today },
      { from: p.weekStart, to: p.today },
      { from: p.monthStart, to: p.today },
      { from: p.lastMonthStart, to: p.lastMonthSameDay },
      { from: p.lastMonthStart, to: p.lastMonthEnd },
    ].map((f) => listSales(f).then((r) => ({ total: r.totals.total, items: r.totals.itemsSold }))),
  );
  const changePercent = lastMonthToDate.total > 0 ? Math.round(((month.total - lastMonthToDate.total) / lastMonthToDate.total) * 100) : null;
  return { periods: p, today, week, month, lastMonthToDate, lastMonth, changePercent };
}

export async function monthByCategory(now = new Date()) {
  const p = dashboardPeriods(now);
  return salesByCategory({ from: p.monthStart, to: p.today });
}

export const SLOW_MOVER_DAYS = 60;

/** Pieces on sale for more than 60 days, oldest first. */
export async function slowMovers(now = new Date(), limit = 10) {
  const before = new Date(now.getTime() - SLOW_MOVER_DAYS * DAY_MS);
  const where = { status: "AVAILABLE" as const, deletedAt: null, publishedAt: { lt: before } };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
      take: limit,
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    }),
    prisma.product.count({ where }),
  ]);
  return {
    total,
    items: rows.map((r) => ({
      id: r.id,
      title: r.titleEn,
      days: Math.floor((now.getTime() - r.publishedAt!.getTime()) / DAY_MS),
      pricing: computePrice(r, now),
      thumbUrl: r.images[0] ? mediaUrl(r.images[0].keyThumb) : null,
    })),
  };
}

/** Available pieces saved by the most shoppers. */
export async function mostWished(limit = 5) {
  const groups = await prisma.wishlistItem.groupBy({
    by: ["productId"],
    where: { product: { status: "AVAILABLE", deletedAt: null } },
    _count: { productId: true },
    orderBy: [{ _count: { productId: "desc" } }, { productId: "asc" }],
    take: limit,
  });
  if (!groups.length) return [];
  const products = await prisma.product.findMany({
    where: { id: { in: groups.map((g) => g.productId) } },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  return groups.flatMap((g) => {
    const p = byId.get(g.productId);
    if (!p) return [];
    return [{ id: p.id, title: p.titleEn, saves: g._count.productId, pricing: computePrice(p), thumbUrl: p.images[0] ? mediaUrl(p.images[0].keyThumb) : null }];
  });
}
