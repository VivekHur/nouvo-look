import { authResponse, isTokenMode } from "@/server/auth/respond";
import { AuthError, register } from "@/server/auth/service";
import { assertSameOrigin } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { clientIp, handler, parseJson } from "@/server/http/handler";
import { registerLimiter } from "@/server/rate-limit";
import { RegisterBody } from "@/server/schemas/shop";
import { CART_COOKIE, mergeGuestCart } from "@/server/services/cart";
import { WISHLIST_COOKIE, mergeGuestWishlist } from "@/server/services/wishlist";

/** Create a customer account (and log in). */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const limit = registerLimiter.hit(clientIp(req));
  if (!limit.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Please try again later.", undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }
  const body = await parseJson(req, RegisterBody);
  try {
    const { user, tokens } = await register(body);
    await mergeGuestCart(user.id, body.cartToken ?? req.cookies.get(CART_COOKIE)?.value);
    await mergeGuestWishlist(user.id, body.wishlistToken ?? req.cookies.get(WISHLIST_COOKIE)?.value);
    return authResponse(user, tokens, isTokenMode(req));
  } catch (e) {
    if (e instanceof AuthError) throw new ApiError(409, "CONFLICT", e.message);
    throw e;
  }
});
