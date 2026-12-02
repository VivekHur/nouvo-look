/** Cookie names and options shared by API routes and the proxy. */
export const ACCESS_COOKIE = "nl_access";
export const REFRESH_COOKIE = "nl_refresh";

export const REFRESH_TOKEN_TTL_DAYS = 30;

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

/** Guest cart token (the cart itself is in the database). */
export const CART_COOKIE = "nl_cart";
export const CART_COOKIE_MAX_AGE = 90 * 86400;

/** Guest wishlist token (the list itself is in the database). */
export const WISHLIST_COOKIE = "nl_wish";
export const WISHLIST_COOKIE_MAX_AGE = 365 * 86400;
