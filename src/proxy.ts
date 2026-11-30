import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/server/auth/cookies";
import { verifyAccessToken } from "@/server/auth/jwt";

const intl = createIntlMiddleware(routing);

/**
 * Route guard (Next.js 16 "proxy", formerly middleware).
 * - Customer pages: language routing (/en/..., /fr/...; "/" picks the visitor's language).
 * - /admin pages: admins only, otherwise redirect to the login page
 *   (or silently refresh the session if a refresh cookie exists).
 * - /api/v1/admin: admins only (route handlers check again).
 */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/session/refresh"];

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  if (!isAdminPage && !pathname.startsWith("/api/")) return intl(req);

  if (PUBLIC_ADMIN_PATHS.some((p) => pathname === p)) return NextResponse.next();

  const bearer = req.headers.get("authorization");
  const token = bearer?.toLowerCase().startsWith("bearer ")
    ? bearer.slice(7).trim()
    : req.cookies.get(ACCESS_COOKIE)?.value;
  const claims = await verifyAccessToken(token);

  if (pathname.startsWith("/api/")) {
    if (!claims) {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Please log in" } }, { status: 401 });
    }
    if (claims.role !== "ADMIN") {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Admin access only" } }, { status: 403 });
    }
    return NextResponse.next();
  }

  if (claims?.role === "ADMIN") return NextResponse.next();

  const next = encodeURIComponent(pathname + search);
  const target =
    !claims && req.cookies.get(REFRESH_COOKIE)
      ? `/admin/session/refresh?next=${next}`
      : `/admin/login?next=${next}`;
  return NextResponse.redirect(new URL(target, req.url));
}

export const config = {
  // Everything except the public API, media files, Next internals and files with an extension.
  matcher: ["/((?!api|media|_next|.*\\..*).*)", "/api/v1/admin/:path*"],
};
