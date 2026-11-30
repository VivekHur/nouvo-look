import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/server/auth/cookies";
import { verifyAccessToken } from "@/server/auth/jwt";

const intl = createIntlMiddleware(routing);
const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(/|$)`);

/**
 * Route guard (Next.js 16 "proxy", formerly middleware).
 * - Customer pages: language routing (/en/..., /fr/...; "/" picks the visitor's language),
 *   plus a silent session refresh for logged-in customers whose 15-minute token expired.
 * - /admin pages: admins only, otherwise redirect to the login page
 *   (or silently refresh the session if a refresh cookie exists).
 * - /api/v1/admin: admins only (route handlers check again).
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/session/")) return NextResponse.next();

  const bearer = req.headers.get("authorization");
  const token = bearer?.toLowerCase().startsWith("bearer ")
    ? bearer.slice(7).trim()
    : req.cookies.get(ACCESS_COOKIE)?.value;
  const claims = await verifyAccessToken(token);
  const canRefresh = !claims && !!req.cookies.get(REFRESH_COOKIE);
  const here = encodeURIComponent(pathname + search);

  // Customer pages
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  if (!isAdminPage && !pathname.startsWith("/api/")) {
    if (canRefresh && LOCALE_PREFIX.test(pathname) && req.method === "GET") {
      return NextResponse.redirect(new URL(`/session/refresh?next=${here}`, req.url));
    }
    return intl(req);
  }

  // Admin API
  if (pathname.startsWith("/api/")) {
    if (!claims) {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Please log in" } }, { status: 401 });
    }
    if (claims.role !== "ADMIN") {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Admin access only" } }, { status: 403 });
    }
    return NextResponse.next();
  }

  // Admin pages
  if (pathname === "/admin/login") return NextResponse.next();
  if (claims?.role === "ADMIN") return NextResponse.next();
  const target = canRefresh ? `/session/refresh?next=${here}` : `/admin/login?next=${here}`;
  return NextResponse.redirect(new URL(target, req.url));
}

export const config = {
  // Everything except the public API, media files, Next internals and files with an extension.
  matcher: ["/((?!api|media|_next|.*\\..*).*)", "/api/v1/admin/:path*"],
};
