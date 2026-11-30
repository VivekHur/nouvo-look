import { cookies } from "next/headers";
import { ACCESS_COOKIE } from "./cookies";
import { verifyAccessToken } from "./jwt";
import { getUserById, type PublicUser } from "./service";

/** For server components: the logged-in user from the access cookie, or null. */
export async function getSessionUser(): Promise<PublicUser | null> {
  const store = await cookies();
  const claims = await verifyAccessToken(store.get(ACCESS_COOKIE)?.value);
  if (!claims) return null;
  return getUserById(claims.sub);
}
