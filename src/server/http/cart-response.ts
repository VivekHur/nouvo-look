import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { CART_COOKIE, CART_COOKIE_MAX_AGE, cookieOptions } from "@/server/auth/cookies";
import { isTokenMode } from "@/server/auth/respond";
import { requestLocale } from "./locale";
import { cartView } from "@/server/services/cart";

/** Cart JSON; when a guest cart was just created, hands its token to the client. */
export async function cartResponse(req: NextRequest, cartId: string | null, newGuestToken?: string) {
  const view = await cartView(cartId, requestLocale(req));
  if (!newGuestToken) return NextResponse.json(view);
  if (isTokenMode(req)) return NextResponse.json({ ...view, cartToken: newGuestToken });
  const res = NextResponse.json(view);
  res.cookies.set(CART_COOKIE, newGuestToken, cookieOptions(CART_COOKIE_MAX_AGE));
  return res;
}
