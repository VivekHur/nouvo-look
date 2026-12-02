import { Prisma, type OrderStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { z } from "@/server/http/zod";
import { mediaUrl } from "@/server/storage";
import { formatOrderNumber } from "@/lib/money";
import { adminUnreadByOrder } from "./chat";
import { sendOrderStatusEmail } from "@/server/email/order-status";

/**
 * Orders as the admin manages them.
 *
 * Status rules:
 * - PLACED, PAID and OUT_FOR_DELIVERY are "open"; the admin can move freely between them
 *   (e.g. undo a "paid" set by mistake). Each move records its date.
 * - COMPLETED: every item still in the order (ACTIVE) becomes SOLD, products become SOLD
 *   (shown with a "Sold" badge, then hidden after the configured days). If no payment date
 *   was recorded (pay on delivery), it's set now.
 * - CANCELLED: every ACTIVE item is RELEASED and its product goes back on sale. Not allowed
 *   once an item has been marked sold (sales can't be undone).
 * - COMPLETED and CANCELLED are final.
 */

export const OPEN_STATUSES: OrderStatus[] = ["PLACED", "PAID", "OUT_FOR_DELIVERY"];

export const AdminOrderListQuery = z.object({
  status: z.enum(["PLACED", "PAID", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED", "OPEN", "NEW"]).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export const OrderStatusInput = z
  .object({ status: z.enum(["PLACED", "PAID", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"]) })
  .openapi("OrderStatusInput");

export const OrderNotesInput = z
  .object({ adminNotes: z.string().trim().max(2000).nullable().transform((v) => v || null) })
  .openapi("OrderNotesInput");

const PAGE_SIZE = 30;

export async function countNewOrders() {
  return prisma.order.count({ where: { source: "WEBSITE", adminViewedAt: null, status: { not: "CANCELLED" } } });
}

export async function countOrdersByStatus() {
  const rows = await prisma.order.groupBy({ by: ["status"], where: { source: "WEBSITE" }, _count: true });
  return Object.fromEntries(rows.map((r) => [r.status, r._count])) as Partial<Record<OrderStatus, number>>;
}

export async function listAdminOrders(query: z.infer<typeof AdminOrderListQuery>) {
  const where: Prisma.OrderWhereInput = { source: "WEBSITE" };
  if (query.status === "OPEN") where.status = { in: OPEN_STATUSES };
  else if (query.status === "NEW") Object.assign(where, { adminViewedAt: null, status: { not: "CANCELLED" } });
  else if (query.status) where.status = query.status;

  const q = query.q?.trim();
  if (q) {
    const num = Number(q.replace(/^NL-?/i, ""));
    where.OR = [
      ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : []),
      { customerName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q.replace(/\s+/g, "") } },
      { phone: { contains: q } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      // Unopened first, then newest.
      orderBy: [{ adminViewedAt: { sort: "asc", nulls: "first" } }, { placedAt: "desc" }],
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { items: { where: { state: { not: "RELEASED" } }, select: { imageKey: true }, take: 4 }, _count: { select: { items: { where: { state: { not: "RELEASED" } } } } } },
    }),
  ]);

  const unread = await adminUnreadByOrder(rows.map((r) => r.id));
  return {
    total,
    page: query.page,
    pageSize: PAGE_SIZE,
    items: rows.map((o) => ({
      unreadMessages: unread.get(o.id) ?? 0,
      id: o.id,
      number: o.number,
      displayNumber: formatOrderNumber(o.number),
      status: o.status,
      isNew: o.adminViewedAt === null && o.status !== "CANCELLED",
      paymentMethod: o.paymentMethod,
      customerName: o.customerName,
      phone: o.phone,
      total: o.total,
      itemCount: o._count.items,
      thumbs: o.items.map((i) => (i.imageKey ? mediaUrl(i.imageKey) : null)),
      placedAt: o.placedAt,
      hasPin: o.lat !== null,
    })),
  };
}

const detailInclude = {
  items: { orderBy: { titleEn: "asc" } },
  user: { select: { id: true, email: true } },
} satisfies Prisma.OrderInclude;

/** Full order for the admin. Opening it marks it as seen. */
export async function getAdminOrder(id: string, { markViewed = true } = {}) {
  let order = await prisma.order.findUnique({ where: { id }, include: detailInclude });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found");
  if (markViewed && !order.adminViewedAt) {
    order = await prisma.order.update({ where: { id }, data: { adminViewedAt: new Date() }, include: detailInclude });
  }
  return adminOrderDto(order);
}

function adminOrderDto(o: Prisma.OrderGetPayload<{ include: typeof detailInclude }>) {
  return {
    ...o,
    accessTokenHash: undefined,
    displayNumber: formatOrderNumber(o.number),
    hasAccount: !!o.user,
    items: o.items.map((i) => ({ ...i, imageUrl: i.imageKey ? mediaUrl(i.imageKey) : null })),
    allowedStatuses: allowedNextStatuses(o.status, o.items.some((i) => i.state === "SOLD")),
  };
}

export type AdminOrder = Awaited<ReturnType<typeof getAdminOrder>>;

export function allowedNextStatuses(current: OrderStatus, hasSoldItems: boolean): OrderStatus[] {
  if (!OPEN_STATUSES.includes(current)) return [];
  const next: OrderStatus[] = [...OPEN_STATUSES.filter((s) => s !== current), "COMPLETED"];
  if (!hasSoldItems) next.push("CANCELLED");
  return next;
}

export async function setOrderStatus(id: string, status: OrderStatus) {
  const now = new Date();
  let firstTime = false; // email the customer only the first time an order reaches a status
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found");
    if (order.status === status) return;
    if (!OPEN_STATUSES.includes(order.status)) {
      throw new ApiError(409, "CONFLICT", `This order is ${order.status === "COMPLETED" ? "completed" : "cancelled"} and can't be changed any more.`);
    }
    firstTime =
      (status === "PAID" && !order.paidAt) ||
      (status === "OUT_FOR_DELIVERY" && !order.outForDeliveryAt) ||
      status === "COMPLETED" ||
      status === "CANCELLED";
    const active = order.items.filter((i) => i.state === "ACTIVE");
    const activeProductIds = active.map((i) => i.productId).filter((x): x is string => !!x);

    // Conditional update: two simultaneous changes can't both succeed.
    const claim = (data: Prisma.OrderUpdateManyMutationInput) =>
      tx.order.updateMany({ where: { id, status: order.status }, data }).then((r) => {
        if (r.count !== 1) throw new ApiError(409, "CONFLICT", "The order changed in the meantime. Please reload.");
      });

    switch (status) {
      case "PLACED":
        await claim({ status });
        break;
      case "PAID":
        await claim({ status, paidAt: order.paidAt ?? now });
        break;
      case "OUT_FOR_DELIVERY":
        await claim({ status, outForDeliveryAt: order.outForDeliveryAt ?? now });
        break;
      case "COMPLETED":
        await claim({ status, completedAt: now, paidAt: order.paidAt ?? now });
        await tx.orderItem.updateMany({ where: { orderId: id, state: "ACTIVE" }, data: { state: "SOLD", soldAt: now } });
        await tx.product.updateMany({ where: { id: { in: activeProductIds }, status: "RESERVED" }, data: { status: "SOLD", soldAt: now } });
        break;
      case "CANCELLED":
        if (order.items.some((i) => i.state === "SOLD")) {
          throw new ApiError(409, "CONFLICT", "Some items in this order are already marked as sold, so it can't be cancelled. Complete it instead.");
        }
        await claim({ status, cancelledAt: now });
        await tx.orderItem.updateMany({ where: { orderId: id, state: "ACTIVE" }, data: { state: "RELEASED" } });
        await tx.product.updateMany({ where: { id: { in: activeProductIds }, status: "RESERVED" }, data: { status: "AVAILABLE" } });
        break;
    }
  });
  if (firstTime) {
    try {
      await sendOrderStatusEmail(id, status);
    } catch (e) {
      console.error("[email] Status email failed", e);
    }
  }
  return getAdminOrder(id, { markViewed: false });
}

export async function setOrderNotes(id: string, adminNotes: string | null) {
  await prisma.order.update({ where: { id }, data: { adminNotes } }).catch(() => {
    throw new ApiError(404, "NOT_FOUND", "Order not found");
  });
  return getAdminOrder(id, { markViewed: false });
}

/** Links for the delivery: phone, WhatsApp (Mauritius +230), maps. */
export function contactLinks(o: { phone: string | null; lat: number | null; lng: number | null }) {
  const digits = o.phone?.replace(/\D/g, "") ?? "";
  const intl = digits.length === 7 || digits.length === 8 ? `230${digits}` : digits;
  return {
    tel: o.phone ? `tel:${o.phone.replace(/[^\d+]/g, "")}` : null,
    whatsapp: intl ? `https://wa.me/${intl}` : null,
    googleMaps: o.lat !== null && o.lng !== null ? `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}` : null,
    osm: o.lat !== null && o.lng !== null ? `https://www.openstreetmap.org/?mlat=${o.lat}&mlon=${o.lng}#map=17/${o.lat}/${o.lng}` : null,
  };
}
