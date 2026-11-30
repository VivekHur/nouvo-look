import { timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { hashToken } from "@/server/auth/service";
import { orderAccessToken } from "@/server/auth/order-link";
import { ApiError } from "@/server/http/errors";
import { mediaUrl, storage } from "@/server/storage";
import { computeOrderTotals, computePrice } from "@/lib/pricing";
import { formatOrderNumber } from "@/lib/money";
import type { CheckoutInput } from "@/server/schemas/shop";
import { findCart, type CartOwner } from "./cart";
import { copySnapshotPhoto, snapshotFields, snapshotInclude } from "./snapshot";
import { customerUnreadByOrder } from "./chat";
import type { ShopLocale } from "./shop";

/**
 * Places an order from the customer's cart:
 * - only the products the customer confirmed (must all be in their cart)
 * - reserved atomically: if any is no longer on sale, nothing is reserved (409 ITEMS_UNAVAILABLE)
 * - prices, discounts, delivery fee and total computed here, never taken from the client;
 *   if the total differs from what the customer saw, nothing happens (409 PRICE_CHANGED)
 * - the delivery fee in force right now is stored on the order
 * - each item is snapshotted (details + copied photo) for the permanent sales history
 */
export async function placeOrder(owner: CartOwner | null, input: z.infer<typeof CheckoutInput>, userId: string | null) {
  const cart = await findCart(owner);
  const inCart = cart
    ? new Set((await prisma.cartItem.findMany({ where: { cartId: cart.id }, select: { productId: true } })).map((i) => i.productId))
    : new Set<string>();
  if (!cart || !input.productIds.every((id) => inCart.has(id))) {
    throw new ApiError(422, "VALIDATION_ERROR", "Your cart has changed. Please review it and try again.");
  }

  const copiedPhotos: string[] = [];
  let accessToken = "";
  try {
    const order = await prisma.$transaction(
      async (tx) => {
        const settings = await tx.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
        if (input.paymentMethod === "QR" && !settings.paymentQrKey) {
          throw new ApiError(422, "VALIDATION_ERROR", "Pay by QR isn't available right now. Please choose Pay on delivery.");
        }

        // 1. Reserve. Row locks make a second, simultaneous checkout wait and then find the items taken.
        const reserved = await tx.product.updateMany({
          where: { id: { in: input.productIds }, status: "AVAILABLE", deletedAt: null },
          data: { status: "RESERVED" },
        });
        if (reserved.count !== input.productIds.length) {
          const taken = await unavailableIds(input.productIds);
          throw new ApiError(409, "ITEMS_UNAVAILABLE", "Sorry, some items were just ordered by someone else.", { productIds: taken });
        }

        // 2. Price everything on the server, at this moment.
        const products = await tx.product.findMany({ where: { id: { in: input.productIds } }, include: snapshotInclude });
        const now = new Date();
        const priced = products.map((p) => ({ p, price: computePrice(p, now) }));
        const totals = computeOrderTotals(
          priced.map((x) => x.price),
          settings.deliveryFee,
        );
        if (totals.total !== input.expectedTotal) {
          throw new ApiError(409, "PRICE_CHANGED", "Prices have changed since you opened checkout. Please check the new total.", {
            total: totals.total,
          });
        }

        // 3. Snapshot items (with a copy of the main photo) and create the order.
        const items = [];
        for (const { p, price } of priced) {
          const imageKey = await copySnapshotPhoto(p);
          if (imageKey) copiedPhotos.push(imageKey);
          items.push(snapshotFields(p, price, imageKey));
        }
        const created = await tx.order.create({
          data: {
            source: "WEBSITE",
            status: "PLACED",
            userId,
            locale: input.locale,
            paymentMethod: input.paymentMethod,
            customerName: input.customerName,
            phone: input.phone,
            email: input.email,
            addressText: input.addressText,
            lat: input.lat === null ? null : Math.round(input.lat * 1e6) / 1e6,
            lng: input.lng === null ? null : Math.round(input.lng * 1e6) / 1e6,
            ...totals,
            items: { create: items },
          },
        });

        // The private link token is derived from the order id; only its hash is stored.
        accessToken = orderAccessToken(created.id);
        await tx.order.update({ where: { id: created.id }, data: { accessTokenHash: hashToken(accessToken) } });

        // 4. The ordered items leave this customer's cart. In other carts they now show as reserved.
        await tx.cartItem.deleteMany({ where: { cartId: cart.id, productId: { in: input.productIds } } });
        return created;
      },
      { timeout: 20_000 },
    );
    return { order, accessToken };
  } catch (e) {
    await Promise.all(copiedPhotos.map((k) => storage().delete(k).catch(() => {})));
    throw e;
  }
}

/**
 * Which of these products are taken. Read outside the (about to be rolled back)
 * transaction, so our own uncommitted reservations don't count.
 */
async function unavailableIds(ids: string[]) {
  const rows = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, deletedAt: true } });
  return rows.filter((r) => r.status !== "AVAILABLE" || r.deletedAt).map((r) => r.id);
}

// ------------------------------------------------------------------ Reading orders (customer side)

const orderInclude = { items: { orderBy: { titleEn: "asc" } } } satisfies Prisma.OrderInclude;
type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function tokenMatches(order: { accessTokenHash: string | null }, token: string | null | undefined) {
  if (!token || !order.accessTokenHash) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(order.accessTokenHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * An order as its customer sees it. Access: the logged-in owner, or anyone with the
 * private link's token. Anything else looks like "not found".
 */
export type OrderAccess = { userId?: string | null; token?: string | null };

/** The order (without items) if this customer may see it, else null. */
export async function findAccessibleOrder(number: number, access: OrderAccess) {
  if (!Number.isInteger(number) || number < 1) return null;
  const order = await prisma.order.findUnique({ where: { number } });
  if (!order || order.source !== "WEBSITE") return null;
  const isOwner = !!access.userId && order.userId === access.userId;
  return isOwner || tokenMatches(order, access.token) ? order : null;
}

export async function getCustomerOrder(number: number, access: OrderAccess, locale: ShopLocale) {
  const allowed = await findAccessibleOrder(number, access);
  if (!allowed) return null;
  const order = await prisma.order.findUniqueOrThrow({ where: { id: allowed.id }, include: orderInclude });
  const settings = await prisma.setting.findUnique({ where: { id: 1 } });
  return customerOrderDto(order, locale, settings?.paymentQrKey ?? null);
}

export function customerOrderDto(o: OrderRow, locale: ShopLocale, paymentQrKey: string | null) {
  return {
    number: o.number,
    displayNumber: formatOrderNumber(o.number),
    status: o.status,
    paymentMethod: o.paymentMethod,
    customerName: o.customerName,
    phone: o.phone,
    email: o.email,
    addressText: o.addressText,
    lat: o.lat,
    lng: o.lng,
    subtotal: o.subtotal,
    discountTotal: o.discountTotal,
    deliveryFee: o.deliveryFee,
    total: o.total,
    placedAt: o.placedAt,
    paidAt: o.paidAt,
    outForDeliveryAt: o.outForDeliveryAt,
    completedAt: o.completedAt,
    cancelledAt: o.cancelledAt,
    // The QR code is shown while a QR order still awaits payment.
    paymentQrUrl: o.paymentMethod === "QR" && o.status === "PLACED" && paymentQrKey ? mediaUrl(paymentQrKey) : null,
    items: o.items.map((i) => ({
      id: i.id,
      title: locale === "fr" && i.titleFr?.trim() ? i.titleFr : i.titleEn,
      letterSizes: i.letterSizes,
      euSizes: i.euSizes,
      imageUrl: i.imageKey ? mediaUrl(i.imageKey) : null,
      originalPrice: i.originalPrice,
      discountAmount: i.discountAmount,
      finalPrice: i.finalPrice,
      removed: i.state === "RELEASED",
    })),
  };
}

export type CustomerOrder = ReturnType<typeof customerOrderDto>;

export async function listCustomerOrders(userId: string) {
  const orders = await prisma.order.findMany({
    where: { userId, source: "WEBSITE" },
    orderBy: { placedAt: "desc" },
    include: { items: { where: { state: { not: "RELEASED" } }, select: { id: true } } },
  });
  const unread = await customerUnreadByOrder(orders.map((o) => o.id));
  return orders.map((o) => ({
    unreadMessages: unread.get(o.id) ?? 0,
    number: o.number,
    displayNumber: formatOrderNumber(o.number),
    status: o.status,
    total: o.total,
    itemCount: o.items.length,
    placedAt: o.placedAt,
  }));
}

/** Total unread shop messages across a customer's orders (header dot). */
export async function countCustomerUnread(userId: string) {
  const orders = await prisma.order.findMany({ where: { userId, source: "WEBSITE" }, select: { id: true } });
  const unread = await customerUnreadByOrder(orders.map((o) => o.id));
  return [...unread.values()].reduce((a, b) => a + b, 0);
}
