import { LoginBody } from "@/server/auth/schemas";
import { authResponse, isTokenMode } from "@/server/auth/respond";
import { AuthError, login, normalizeEmail } from "@/server/auth/service";
import { assertSameOrigin } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { clientIp, handler, parseJson } from "@/server/http/handler";
import { loginLimiter } from "@/server/rate-limit";
import { CART_COOKIE, mergeGuestCart } from "@/server/services/cart";
import { WISHLIST_COOKIE, mergeGuestWishlist } from "@/server/services/wishlist";

export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const body = await parseJson(req, LoginBody);
  const key = `${clientIp(req)}|${normalizeEmail(body.email)}`;

  const limit = loginLimiter.hit(key);
  if (!limit.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many login attempts. Please wait and try again.", undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  try {
    const { user, tokens } = await login(body.email, body.password);
    loginLimiter.reset(key);
    await mergeGuestCart(user.id, body.cartToken ?? req.cookies.get(CART_COOKIE)?.value);
    if (user.role === "CUSTOMER") await mergeGuestWishlist(user.id, body.wishlistToken ?? req.cookies.get(WISHLIST_COOKIE)?.value);
    return authResponse(user, tokens, isTokenMode(req));
  } catch (e) {
    if (e instanceof AuthError) throw new ApiError(401, e.code, e.message);
    throw e;
  }
});
