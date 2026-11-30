import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { hashToken } from "@/server/auth/service";
import { getAuth } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { mediaUrl } from "@/server/storage";
import { computeOrderTotals, computePrice, type PriceResult } from "@/lib/pricing";
import { getSettings } from "./settings";
import type { ShopLocale } from "./shop";

/**
 * Carts. A logged-in customer's cart belongs to their account; a guest's cart is
 * identified by a random token (httpOnly cookie on the website, `X-Cart-Token`
 * header for API clients). Only the token's hash is stored.
 * Items are never "held" by a cart: availability is checked every time the cart
 * is shown and again, atomically, when the order is placed.
 */

export { CART_COOKIE, CART_COOKIE_MAX_AGE } from "@/server/auth/cookies";
import { CART_COOKIE } from "@/server/auth/cookies";
export const MAX_CART_ITEMS = 30;

export type CartOwner = { userId: string } | { guestToken: string };

/** Who owns the cart for this API request (account first, then guest token). */
export async function cartOwnerFromRequest(req: NextRequest): Promise<CartOwner | null> {
  const auth = await getAuth(req);
  if (auth) return { userId: auth.sub };
  const token = req.headers.get("x-cart-token") ?? req.cookies.get(CART_COOKIE)?.value;
  return token ? { guestToken: token } : null;
}

function whereOwner(owner: CartOwner): Prisma.CartWhereUniqueInput {
  return "userId" in owner ? { userId: owner.userId } : { guestToken: hashToken(owner.guestToken) };
}

export async function findCart(owner: CartOwner | null) {
  if (!owner) return null;
  return prisma.cart.findUnique({ where: whereOwner(owner) });
}

/** Returns the cart, creating it if needed. `newGuestToken` is set when a guest cart was created. */
export async function getOrCreateCart(owner: CartOwner | null): Promise<{ cartId: string; newGuestToken?: string }> {
  const existing = await findCart(owner);
  if (existing) return { cartId: existing.id };
  if (owner && "userId" in owner) {
    const cart = await prisma.cart.upsert({ where: { userId: owner.userId }, update: {}, create: { userId: owner.userId } });
    return { cartId: cart.id };
  }
  const token = randomBytes(24).toString("base64url");
  const cart = await prisma.cart.create({ data: { guestToken: hashToken(token) } });
  return { cartId: cart.id, newGuestToken: token };
}

export async function addToCart(cartId: string, productId: string) {
  const product = await prisma.product.findFirst({ where: { id: productId, deletedAt: null }, select: { status: true } });
  if (!product || !["AVAILABLE", "RESERVED", "SOLD"].includes(product.status)) {
    throw new ApiError(404, "NOT_FOUND", "This item is no longer available");
  }
  if (product.status !== "AVAILABLE") {
    throw new ApiError(409, "ITEMS_UNAVAILABLE", product.status === "SOLD" ? "This item has been sold" : "This item is reserved", { productId, reason: product.status });
  }
  const count = await prisma.cartItem.count({ where: { cartId } });
  if (count >= MAX_CART_ITEMS) throw new ApiError(422, "VALIDATION_ERROR", `Your cart can hold up to ${MAX_CART_ITEMS} items`);
  await prisma.cartItem.upsert({
    where: { cartId_productId: { cartId, productId } },
    update: {},
    create: { cartId, productId },
  });
  await prisma.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
}

export async function removeFromCart(cartId: string, productId: string) {
  await prisma.cartItem.deleteMany({ where: { cartId, productId } });
}

/** Moves a guest cart's items into the customer's cart (on login/register). */
export async function mergeGuestCart(userId: string, guestToken: string | undefined | null) {
  if (!guestToken) return;
  const guest = await prisma.cart.findUnique({ where: { guestToken: hashToken(guestToken) }, include: { items: true } });
  if (!guest) return;
  const { cartId } = await getOrCreateCart({ userId });
  if (guest.id === cartId) return;
  const existing = await prisma.cartItem.count({ where: { cartId } });
  const room = Math.max(0, MAX_CART_ITEMS - existing);
  await prisma.$transaction([
    prisma.cartItem.createMany({
      data: guest.items.slice(0, room).map((i) => ({ cartId, productId: i.productId, addedAt: i.addedAt })),
      skipDuplicates: true,
    }),
    prisma.cart.delete({ where: { id: guest.id } }),
  ]);
}

export type CartUnavailableReason = "RESERVED" | "SOLD" | "UNAVAILABLE";

export type CartLine = {
  productId: string;
  slug: string;
  title: string;
  letterSizes: string[];
  euSizes: number[];
  imageUrl: string | null;
  pricing: PriceResult;
  available: boolean;
  reason: CartUnavailableReason | null;
};

export type CartView = {
  items: CartLine[];
  availableCount: number;
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  total: number;
  canCheckout: boolean;
  paymentQrAvailable: boolean;
};

/**
 * The cart as the customer sees it. Unavailable items (reserved, sold, hidden,
 * deleted) stay listed with a reason but are excluded from totals and checkout.
 */
export async function cartView(cartId: string | null, locale: ShopLocale, now = new Date()): Promise<CartView> {
  const settings = await getSettings();
  const rows = cartId
    ? await prisma.cartItem.findMany({
        where: { cartId },
        orderBy: { addedAt: "desc" },
        include: { product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } },
      })
    : [];

  const items: CartLine[] = rows.map(({ product: p }) => {
    const reason: CartUnavailableReason | null =
      p.deletedAt || !["AVAILABLE", "RESERVED", "SOLD"].includes(p.status)
        ? "UNAVAILABLE"
        : p.status === "RESERVED"
          ? "RESERVED"
          : p.status === "SOLD"
            ? "SOLD"
            : null;
    return {
      productId: p.id,
      slug: p.slug,
      title: locale === "fr" && p.titleFr?.trim() ? p.titleFr : p.titleEn,
      letterSizes: p.letterSizes,
      euSizes: p.euSizes,
      imageUrl: p.images[0] ? mediaUrl(p.images[0].keyThumb) : null,
      pricing: computePrice(p, now),
      available: reason === null,
      reason,
    };
  });

  const available = items.filter((i) => i.available);
  const totals = computeOrderTotals(available.map((i) => i.pricing), settings.deliveryFee);
  const nothingToOrder = available.length === 0;
  return {
    items,
    availableCount: available.length,
    ...totals,
    // Nothing orderable → no delivery fee either.
    deliveryFee: nothingToOrder ? 0 : totals.deliveryFee,
    total: nothingToOrder ? 0 : totals.total,
    canCheckout: available.length > 0,
    paymentQrAvailable: !!settings.paymentQrKey,
  };
}

export async function cartCount(owner: CartOwner | null): Promise<number> {
  const cart = await findCart(owner);
  return cart ? prisma.cartItem.count({ where: { cartId: cart.id } }) : 0;
}
