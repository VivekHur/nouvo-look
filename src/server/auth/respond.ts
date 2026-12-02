import { NextResponse } from "next/server";
import { ACCESS_COOKIE, CART_COOKIE, REFRESH_COOKIE, WISHLIST_COOKIE, REFRESH_TOKEN_TTL_DAYS, cookieOptions } from "./cookies";
import type { PublicUser, TokenPair } from "./service";

/**
 * Website clients get httpOnly cookies; mobile/API clients ("token mode")
 * get the tokens in the JSON body instead.
 */
export function authResponse(user: PublicUser, tokens: TokenPair, tokenMode: boolean) {
  if (tokenMode) {
    return NextResponse.json({
      user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessTokenExpiresIn: tokens.accessTokenExpiresIn,
    });
  }
  const res = NextResponse.json({ user });
  setAuthCookies(res, tokens);
  // Any guest cart has been merged into the account.
  res.cookies.set(CART_COOKIE, "", cookieOptions(0));
  // ...and so has a customer's guest wishlist.
  if (user.role === "CUSTOMER") res.cookies.set(WISHLIST_COOKIE, "", cookieOptions(0));
  return res;
}

export function setAuthCookies(res: NextResponse, tokens: TokenPair) {
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(tokens.accessTokenExpiresIn));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(REFRESH_TOKEN_TTL_DAYS * 86400));
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, "", cookieOptions(0));
  res.cookies.set(REFRESH_COOKIE, "", cookieOptions(0));
}

export function isTokenMode(req: Request) {
  return req.headers.get("x-auth-mode")?.toLowerCase() === "token";
}
