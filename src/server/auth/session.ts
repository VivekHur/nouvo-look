import { cookies } from "next/headers";
import { ACCESS_COOKIE, CART_COOKIE, WISHLIST_COOKIE } from "./cookies";
import { verifyAccessToken, type AccessClaims } from "./jwt";
import { getUserById, type PublicUser } from "./service";

/** For server components: the logged-in user's token claims (no DB lookup), or null. */
export async function getSessionClaims(): Promise<AccessClaims | null> {
  const store = await cookies();
  return verifyAccessToken(store.get(ACCESS_COOKIE)?.value);
}

/** For server components: the logged-in user from the access cookie, or null. */
export async function getSessionUser(): Promise<PublicUser | null> {
  const claims = await getSessionClaims();
  return claims ? getUserById(claims.sub) : null;
}

/** For server components: whose cart to show (account, else guest cookie). */
export async function getSessionCartOwner(): Promise<{ userId: string } | { guestToken: string } | null> {
  const claims = await getSessionClaims();
  if (claims) return { userId: claims.sub };
  const token = (await cookies()).get(CART_COOKIE)?.value;
  return token ? { guestToken: token } : null;
}

/** For server components: whose wishlist to show (account, else guest cookie). */
export async function getSessionWishlistOwner(): Promise<{ userId: string } | { guestToken: string } | null> {
  const claims = await getSessionClaims();
  if (claims?.role === "CUSTOMER") return { userId: claims.sub };
  const token = (await cookies()).get(WISHLIST_COOKIE)?.value;
  return token ? { guestToken: token } : null;
}
