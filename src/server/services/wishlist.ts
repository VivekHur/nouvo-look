import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { hashToken } from "@/server/auth/service";
import { WISHLIST_COOKIE } from "@/server/auth/cookies";
import { getAuth } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { cardSelect, shopVisibility, toCard, type ShopCard, type ShopLocale } from "./shop";

/**
 * Saved pieces ("hearts"). Works like the cart: a logged-in customer's list
 * belongs to the account; a guest's list is identified by a random token
 * (httpOnly cookie on the website, `X-Wishlist-Token` for API clients), and only
 * its hash is stored. The guest list merges into the account on login/register.
 */

export { WISHLIST_COOKIE, WISHLIST_COOKIE_MAX_AGE } from "@/server/auth/cookies";
export const MAX_WISHLIST_ITEMS = 100;

export type WishlistOwner = { userId: string } | { guestToken: string };

/** Whose wishlist this API request is about (customer account first, then guest token). */
export async function wishlistOwnerFromRequest(req: NextRequest): Promise<WishlistOwner | null> {
  const auth = await getAuth(req);
  if (auth?.role === "CUSTOMER") return { userId: auth.sub };
  const token = req.headers.get("x-wishlist-token") ?? req.cookies.get(WISHLIST_COOKIE)?.value;
  return token ? { guestToken: token } : null;
}

function whereOwner(owner: WishlistOwner): Prisma.WishlistWhereUniqueInput {
  return "userId" in owner ? { userId: owner.userId } : { guestToken: hashToken(owner.guestToken) };
}

export async function findWishlist(owner: WishlistOwner | null) {
  if (!owner) return null;
  return prisma.wishlist.findUnique({ where: whereOwner(owner) });
}

/** Returns the list, creating it if needed. `newGuestToken` is set when a guest list was created. */
export async function getOrCreateWishlist(owner: WishlistOwner | null): Promise<{ wishlistId: string; newGuestToken?: string }> {
  const existing = await findWishlist(owner);
  if (existing) return { wishlistId: existing.id };
  if (owner && "userId" in owner) {
    const w = await prisma.wishlist.upsert({ where: { userId: owner.userId }, update: {}, create: { userId: owner.userId } });
    return { wishlistId: w.id };
  }
  const token = randomBytes(24).toString("base64url");
  const w = await prisma.wishlist.create({ data: { guestToken: hashToken(token) } });
  return { wishlistId: w.id, newGuestToken: token };
}

/** Saves a piece the shop currently shows (available, reserved or recently sold). */
export async function addToWishlist(wishlistId: string, productId: string) {
  const { where } = await shopVisibility(new Date());
  const visible = await prisma.product.count({ where: { AND: [where, { id: productId }] } });
  if (!visible) throw new ApiError(404, "NOT_FOUND", "This item is no longer available");
  const already = await prisma.wishlistItem.findUnique({ where: { wishlistId_productId: { wishlistId, productId } } });
  if (already) return;
  const count = await prisma.wishlistItem.count({ where: { wishlistId } });
  if (count >= MAX_WISHLIST_ITEMS) throw new ApiError(422, "VALIDATION_ERROR", `You can save up to ${MAX_WISHLIST_ITEMS} pieces`);
  await prisma.wishlistItem.create({ data: { wishlistId, productId } });
}

export async function removeFromWishlist(wishlistId: string, productId: string) {
  await prisma.wishlistItem.deleteMany({ where: { wishlistId, productId } });
}

/** Moves a guest list's pieces into the customer's list (on login/register). */
export async function mergeGuestWishlist(userId: string, guestToken: string | undefined | null) {
  if (!guestToken) return;
  const guest = await prisma.wishlist.findUnique({ where: { guestToken: hashToken(guestToken) }, include: { items: true } });
  if (!guest) return;
  const { wishlistId } = await getOrCreateWishlist({ userId });
  if (guest.id === wishlistId) return;
  const existing = await prisma.wishlistItem.count({ where: { wishlistId } });
  const room = Math.max(0, MAX_WISHLIST_ITEMS - existing);
  await prisma.$transaction([
    prisma.wishlistItem.createMany({
      data: guest.items.slice(0, room).map((i) => ({ wishlistId, productId: i.productId, addedAt: i.addedAt })),
      skipDuplicates: true,
    }),
    prisma.wishlist.delete({ where: { id: guest.id } }),
  ]);
}

/** Ids of the saved pieces (to show filled hearts). */
export async function wishlistIds(owner: WishlistOwner | null): Promise<Set<string>> {
  const w = await findWishlist(owner);
  if (!w) return new Set();
  const rows = await prisma.wishlistItem.findMany({ where: { wishlistId: w.id }, select: { productId: true } });
  return new Set(rows.map((r) => r.productId));
}

/** Saved pieces the shop still shows, newest saved first (hidden, deleted and long-sold ones are left out). */
export async function wishlistView(wishlistId: string | null, locale: ShopLocale, now = new Date()): Promise<{ items: ShopCard[]; count: number }> {
  if (!wishlistId) return { items: [], count: 0 };
  const vis = await shopVisibility(now);
  const rows = await prisma.wishlistItem.findMany({
    where: { wishlistId, product: vis.where },
    orderBy: { addedAt: "desc" },
    select: { product: { select: cardSelect } },
  });
  const items = rows.map((r) => toCard(r.product, locale, now, vis.newSince));
  return { items, count: items.length };
}

export async function wishlistCount(owner: WishlistOwner | null): Promise<number> {
  const w = await findWishlist(owner);
  if (!w) return 0;
  const { where } = await shopVisibility(new Date());
  return prisma.wishlistItem.count({ where: { wishlistId: w.id, product: where } });
}
