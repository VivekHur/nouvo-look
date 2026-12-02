import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { z } from "@/server/http/zod";
import { mediaUrl } from "@/server/storage";
import { endOfDayMuExclusive, startOfDayMu, toMuDay, todayMu } from "@/lib/dates";
import { formatOrderNumber } from "@/lib/money";
import { formatSizes } from "@/lib/sizes";

/**
 * Sales history = every order item marked SOLD (website orders and offline sales),
 * read from the snapshot taken at the time of the order, so it never changes when
 * products are edited or deleted. Dates are filtered on the day the item was sold
 * (Mauritius time).
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const SalesQuery = z.object({
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
  categoryId: z.string().max(60).optional().catch(undefined),
  batchId: z.string().max(60).optional().catch(undefined),
  paymentMethod: z.enum(["QR", "ON_DELIVERY", "CASH", "OTHER"]).optional().catch(undefined),
});

export type SalesFilters = z.infer<typeof SalesQuery>;

/** Defaults to the current month (Mauritius time). */
export function withDefaultPeriod(f: SalesFilters): SalesFilters & { from: string; to: string } {
  const today = todayMu();
  return { ...f, from: f.from ?? `${today.slice(0, 8)}01`, to: f.to ?? today };
}

function where(f: SalesFilters): Prisma.OrderItemWhereInput {
  const soldAt: Prisma.DateTimeFilter = {};
  if (f.from) soldAt.gte = startOfDayMu(f.from);
  if (f.to) soldAt.lt = endOfDayMuExclusive(f.to);
  return {
    state: "SOLD",
    ...(f.from || f.to ? { soldAt } : {}),
    ...(f.categoryId ? { categoryId: f.categoryId } : {}),
    ...(f.batchId ? { batchId: f.batchId } : {}),
    ...(f.paymentMethod ? { order: { paymentMethod: f.paymentMethod } } : {}),
  };
}

const include = { order: true } satisfies Prisma.OrderItemInclude;
type SaleRow = Prisma.OrderItemGetPayload<{ include: typeof include }>;

function totalsFor(rows: SaleRow[], allSoldCountByOrder: Map<string, number>) {
  const orders = new Map<string, { deliveryFee: number; matched: number }>();
  for (const r of rows) {
    const o = orders.get(r.orderId) ?? { deliveryFee: r.order.deliveryFee, matched: 0 };
    o.matched++;
    orders.set(r.orderId, o);
  }
  // A delivery fee is counted once per order, and only if all of that order's sold items are in this list
  // (so filtering by category doesn't attribute a whole order's fee to one category).
  let deliveryFees = 0;
  for (const [orderId, o] of orders) if (o.matched === allSoldCountByOrder.get(orderId)) deliveryFees += o.deliveryFee;

  const itemRevenue = rows.reduce((s, r) => s + r.finalPrice, 0);
  return {
    itemsSold: rows.length,
    orders: orders.size,
    originalValue: rows.reduce((s, r) => s + r.originalPrice, 0),
    discounts: rows.reduce((s, r) => s + r.discountAmount, 0),
    itemRevenue,
    deliveryFees,
    total: itemRevenue + deliveryFees,
  };
}

async function soldCountByOrder(orderIds: string[]) {
  const counts = await prisma.orderItem.groupBy({ by: ["orderId"], where: { orderId: { in: orderIds }, state: "SOLD" }, _count: true });
  return new Map(counts.map((c) => [c.orderId, c._count]));
}

export const SALES_PAGE_LIMIT = 300;

export async function listSales(filters: SalesFilters) {
  const rows = await prisma.orderItem.findMany({
    where: where(filters),
    include,
    orderBy: [{ soldAt: "desc" }, { id: "asc" }],
  });
  const totals = totalsFor(rows, await soldCountByOrder([...new Set(rows.map((r) => r.orderId))]));
  return {
    totals,
    count: rows.length,
    items: rows.slice(0, SALES_PAGE_LIMIT).map((r) => ({
      id: r.id,
      soldAt: r.soldAt,
      orderId: r.orderId,
      orderNumber: formatOrderNumber(r.order.number),
      source: r.order.source,
      paymentMethod: r.order.paymentMethod,
      customerName: r.order.customerName,
      phone: r.order.phone,
      title: r.titleEn,
      categoryName: r.categoryName,
      batchName: r.batchName,
      sizes: sizesText(r),
      imageUrl: r.imageKey ? mediaUrl(r.imageKey) : null,
      originalPrice: r.originalPrice,
      discountAmount: r.discountAmount,
      finalPrice: r.finalPrice,
    })),
  };
}

const sizesText = (r: { letterSizes: string[]; euSizes: number[] }) =>
  [formatSizes(r.letterSizes), r.euSizes.length ? `EU ${formatSizes(r.euSizes)}` : ""].filter(Boolean).join(" · ");

/** Category and batch choices for the filters (current ones plus any seen in past sales). */
export async function salesFilterOptions() {
  const [cats, batches, soldCats, soldBatches] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
    prisma.batch.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true } }),
    prisma.orderItem.findMany({ where: { state: "SOLD", categoryId: { not: null } }, distinct: ["categoryId"], select: { categoryId: true, categoryName: true } }),
    prisma.orderItem.findMany({ where: { state: "SOLD", batchId: { not: null } }, distinct: ["batchId"], select: { batchId: true, batchName: true } }),
  ]);
  const categories = new Map(cats.map((c) => [c.id, c.nameEn]));
  for (const s of soldCats) if (s.categoryId && !categories.has(s.categoryId)) categories.set(s.categoryId, `${s.categoryName} (deleted)`);
  const batchMap = new Map(batches.map((b) => [b.id, b.name]));
  for (const s of soldBatches) if (s.batchId && !batchMap.has(s.batchId)) batchMap.set(s.batchId, `${s.batchName ?? "Batch"} (deleted)`);
  return {
    categories: [...categories].map(([id, name]) => ({ id, name })),
    batches: [...batchMap].map(([id, name]) => ({ id, name })),
  };
}

// ------------------------------------------------------------------ CSV export

const CSV_COLUMNS = [
  "Sold date",
  "Order",
  "Source",
  "Order status",
  "Payment method",
  "Placed",
  "Paid",
  "Completed",
  "Customer name",
  "Phone",
  "Email",
  "Delivery address",
  "Latitude",
  "Longitude",
  "Title (EN)",
  "Title (FR)",
  "Category",
  "Batch",
  "Brand",
  "Letter size",
  "EU size",
  "Size notes",
  "Measurements (cm)",
  "Condition",
  "Original price (Rs)",
  "Discount (Rs)",
  "Final price (Rs)",
  "Order delivery fee (Rs)",
  "Order total (Rs)",
  "Photo",
];

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Neutralise spreadsheet formulas (CSV injection); plain numbers like "+230 5712 3456" are left alone.
  if (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-][\d\s().]+$/.test(s))) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const muDateTime = (d: Date | null) => (d ? `${toMuDay(d)} ${new Date(d.getTime() + 4 * 3600_000).toISOString().slice(11, 16)}` : "");

/** Every matching sale, one row per item. UTF-8 with BOM so Excel shows accents correctly. */
export async function salesCsv(filters: SalesFilters): Promise<string> {
  const rows = await prisma.orderItem.findMany({ where: where(filters), include, orderBy: [{ soldAt: "asc" }, { id: "asc" }] });
  const base = (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");
  const measurements = (m: unknown) =>
    Object.entries((m ?? {}) as Record<string, number>)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
  const lines = rows.map((r) =>
    [
      muDateTime(r.soldAt),
      formatOrderNumber(r.order.number),
      r.order.source === "OFFLINE" ? "Offline" : "Website",
      r.order.status,
      r.order.paymentMethod,
      muDateTime(r.order.placedAt),
      muDateTime(r.order.paidAt),
      muDateTime(r.order.completedAt),
      r.order.customerName,
      r.order.phone,
      r.order.email,
      r.order.addressText,
      r.order.lat,
      r.order.lng,
      r.titleEn,
      r.titleFr,
      r.categoryName,
      r.batchName,
      r.brand,
      formatSizes(r.letterSizes),
      formatSizes(r.euSizes),
      r.sizeNotes,
      measurements(r.measurements),
      r.condition,
      r.originalPrice,
      r.discountAmount,
      r.finalPrice,
      r.order.deliveryFee,
      r.order.total,
      r.imageKey ? `${base}/media/${r.imageKey}` : "",
    ]
      .map(csvCell)
      .join(","),
  );
  return "﻿" + [CSV_COLUMNS.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}

/** Sales grouped by category (from the order snapshot), biggest first. */
export async function salesByCategory(filters: SalesFilters) {
  const groups = await prisma.orderItem.groupBy({
    by: ["categoryName"],
    where: where(filters),
    _sum: { finalPrice: true },
    _count: true,
  });
  return groups
    .map((g) => ({ name: g.categoryName || "No category", revenue: g._sum.finalPrice ?? 0, items: g._count }))
    .sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));
}
