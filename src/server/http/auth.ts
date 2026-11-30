import type { NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/server/auth/cookies";
import { verifyAccessToken, type AccessClaims } from "@/server/auth/jwt";
import { ApiError } from "./errors";

export type AuthContext = AccessClaims & { via: "bearer" | "cookie" };

/**
 * Reads the caller's identity from `Authorization: Bearer <token>` (mobile/API clients)
 * or the httpOnly access cookie (website). Returns null if not logged in.
 */
export async function getAuth(req: NextRequest): Promise<AuthContext | null> {
  const header = req.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) {
    const claims = await verifyAccessToken(header.slice(7).trim());
    return claims ? { ...claims, via: "bearer" } : null;
  }
  const claims = await verifyAccessToken(req.cookies.get(ACCESS_COOKIE)?.value);
  if (!claims) return null;
  assertSameOrigin(req);
  return { ...claims, via: "cookie" };
}

export async function requireUser(req: NextRequest): Promise<AuthContext> {
  const auth = await getAuth(req);
  if (!auth) throw new ApiError(401, "UNAUTHORIZED", "Please log in");
  return auth;
}

export async function requireAdmin(req: NextRequest): Promise<AuthContext> {
  const auth = await requireUser(req);
  if (auth.role !== "ADMIN") throw new ApiError(403, "FORBIDDEN", "Admin access only");
  return auth;
}

/**
 * CSRF protection for cookie-authenticated requests that change data:
 * the Origin header (sent by all modern browsers) must match this site.
 */
export function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients don't send Origin, and they don't send our cookies cross-site
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, "FORBIDDEN", "Cross-site request blocked");
  }
  if (originHost !== host) throw new ApiError(403, "FORBIDDEN", "Cross-site request blocked");
}
