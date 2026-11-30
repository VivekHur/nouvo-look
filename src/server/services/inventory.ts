import type { z } from "zod";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { storage } from "@/server/storage";
import { computeOrderTotals, computePrice } from "@/lib/pricing";
import { endOfDayMuExclusive, startOfDayMu, todayMu } from "@/lib/dates";
import { getAdminProduct, publishProblems } from "./products";
import { copySnapshotPhoto, snapshotFields, snapshotInclude } from "./snapshot";
import type { SellInput } from "@/server/schemas/admin";

/**
 * Status changes the admin makes on a single product.
 *   DRAFT/HIDDEN → AVAILABLE (publish / unhide)
 *   AVAILABLE    → HIDDEN    (hide)
 *   RESERVED     → AVAILABLE (release from its order; order totals recalculated)
 *   AVAILABLE    → SOLD      (offline sale: creates an OFFLINE order for sales history)
 *   RESERVED     → SOLD      (sold within its order)
 * Every change is a conditional update on the current status, so two
 * simultaneous actions can't both succeed.
 */

function conflict(message: string): never {
  throw new ApiError(409, "CONFLICT", message);
}

async function loadProduct(id: string) {
  const p = await prisma.product.findFirst({ where: { id, deletedAt: null }, include: { images: true } });
  if (!p) throw new ApiError(404, "NOT_FOUND", "Product not found");
  return p;
}

export async function publishProduct(id: string) {
  const p = await loadProduct(id);
  if (p.status !== "DRAFT" && p.status !== "HIDDEN") conflict("Only drafts and hidden items can be put on sale");
  const problems = publishProblems(p);
  if (problems.length) {
    throw new ApiError(422, "VALIDATION_ERROR", "This item isn't ready to go on sale yet", problems);
  }
  const res = await prisma.product.updateMany({
    where: { id, status: p.status },
    data: { status: "AVAILABLE", publishedAt: p.publishedAt ?? new Date() },
  });
  if (res.count !== 1) conflict("The item changed in the meantime. Please reload.");
  return getAdminProduct(id);
}

export async function hideProduct(id: string) {
  const res = await prisma.product.updateMany({ where: { id, deletedAt: null, status: "AVAILABLE" }, data: { status: "HIDDEN" } });
  if (res.count !== 1) {
    await loadProduct(id);
    conflict("Only items that are on sale can be hidden");
  }
  return getAdminProduct(id);
}

/** Recalculates an order's totals from its remaining (not released) items. The delivery fee never changes. */
async function recalcOrderTotals(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], orderId: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  const kept = order.items.filter((i) => i.state !== "RELEASED");
  const totals = computeOrderTotals(kept, order.deliveryFee);
  await tx.order.update({ where: { id: orderId }, data: totals });
}

export async function releaseProduct(id: string) {
  const p = await loadProduct(id);
  if (p.status !== "RESERVED") conflict("Only reserved items can be released");

  await prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findFirst({
      where: { productId: id, state: "ACTIVE" },
      include: { order: { include: { items: true } } },
    });
    if (item) {
      const remaining = item.order.items.filter((i) => i.id !== item.id && i.state !== "RELEASED");
      if (remaining.length === 0) {
        conflict("This is the only item in its order. Cancel the order instead (that releases the item).");
      }
      await tx.orderItem.update({ where: { id: item.id }, data: { state: "RELEASED" } });
      await recalcOrderTotals(tx, item.orderId);
    }
    const res = await tx.product.updateMany({ where: { id, status: "RESERVED" }, data: { status: "AVAILABLE" } });
    if (res.count !== 1) conflict("The item changed in the meantime. Please reload.");
  });
  return getAdminProduct(id);
}

export async function sellProduct(id: string, input: z.infer<typeof SellInput>) {
  const p = await loadProduct(id);
  if (p.status === "RESERVED") return sellReservedProduct(id);
  if (p.status !== "AVAILABLE") conflict("Only items that are on sale or reserved can be marked as sold");
  return sellOffline(id, input);
}

/** Item reserved in an order → sold (the order itself is updated separately by the admin). */
async function sellReservedProduct(id: string) {
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const res = await tx.product.updateMany({ where: { id, status: "RESERVED" }, data: { status: "SOLD", soldAt: now } });
    if (res.count !== 1) conflict("The item changed in the meantime. Please reload.");
    await tx.orderItem.updateMany({ where: { productId: id, state: "ACTIVE" }, data: { state: "SOLD", soldAt: now } });
  });
  return getAdminProduct(id);
}

/** Sold outside the website (Instagram, in person...). Recorded as an OFFLINE order for sales history. */
async function sellOffline(id: string, input: z.infer<typeof SellInput>) {
  if (!input.customerName) throw new ApiError(422, "VALIDATION_ERROR", "Enter the customer's name");
  if (!input.paymentMethod) throw new ApiError(422, "VALIDATION_ERROR", "Choose how the customer paid");

  const product = await prisma.product.findUniqueOrThrow({ where: { id }, include: snapshotInclude });
  const listed = computePrice(product);
  const finalPrice = input.finalPrice ?? listed.finalPrice;
  if (finalPrice > product.price) {
    throw new ApiError(422, "VALIDATION_ERROR", "The sale price can't be higher than the item's price. Edit the item's price first.");
  }
  const price = { originalPrice: product.price, finalPrice, discountAmount: product.price - finalPrice };

  const today = todayMu();
  const soldOn = input.soldOn ?? today;
  if (soldOn > today) throw new ApiError(422, "VALIDATION_ERROR", "The sale date can't be in the future");
  // Today → now; a past day → midday that day (Mauritius time).
  const soldAt =
    soldOn === today
      ? new Date()
      : new Date((startOfDayMu(soldOn).getTime() + endOfDayMuExclusive(soldOn).getTime()) / 2);

  const imageKey = await copySnapshotPhoto(product);
  try {
    await prisma.$transaction(async (tx) => {
      const res = await tx.product.updateMany({ where: { id, status: "AVAILABLE" }, data: { status: "SOLD", soldAt } });
      if (res.count !== 1) conflict("The item changed in the meantime. Please reload.");
      const totals = computeOrderTotals([price], input.deliveryFee);
      await tx.order.create({
        data: {
          source: "OFFLINE",
          status: "COMPLETED",
          paymentMethod: input.paymentMethod!,
          customerName: input.customerName!,
          phone: input.phone,
          email: input.email,
          adminNotes: input.notes,
          ...totals,
          placedAt: soldAt,
          paidAt: soldAt,
          completedAt: soldAt,
          items: { create: { ...snapshotFields(product, price, imageKey), state: "SOLD", soldAt } },
        },
      });
      await tx.cartItem.deleteMany({ where: { productId: id } });
    });
  } catch (e) {
    if (imageKey) await storage().delete(imageKey);
    throw e;
  }
  return getAdminProduct(id);
}
