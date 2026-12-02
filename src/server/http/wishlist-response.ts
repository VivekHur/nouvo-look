import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookieOptions } from "@/server/auth/cookies";
import { isTokenMode } from "@/server/auth/respond";
import { requestLocale } from "./locale";
import { WISHLIST_COOKIE, WISHLIST_COOKIE_MAX_AGE, wishlistView } from "@/server/services/wishlist";

/** Wishlist JSON; when a guest list was just created, hands its token to the client. */
export async function wishlistResponse(req: NextRequest, wishlistId: string | null, newGuestToken?: string) {
  const view = await wishlistView(wishlistId, requestLocale(req));
  if (!newGuestToken) return NextResponse.json(view);
  if (isTokenMode(req)) return NextResponse.json({ ...view, wishlistToken: newGuestToken });
  const res = NextResponse.json(view);
  res.cookies.set(WISHLIST_COOKIE, newGuestToken, cookieOptions(WISHLIST_COOKIE_MAX_AGE));
  return res;
}
