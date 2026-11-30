import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/server/auth/cookies";
import { clearAuthCookies, setAuthCookies } from "@/server/auth/respond";
import { refresh } from "@/server/auth/service";
import { safeLocalPath } from "@/lib/safe-redirect";

/**
 * Silent session refresh during page navigation (access tokens last 15 min).
 * The proxy sends browsers here when the access cookie expired but a refresh
 * cookie exists; we rotate the tokens and send them back where they were going.
 */
export async function GET(req: NextRequest) {
  const next = safeLocalPath(req.nextUrl.searchParams.get("next"));
  const isAdmin = next === "/admin" || next.startsWith("/admin/");
  const token = req.cookies.get(REFRESH_COOKIE)?.value;
  try {
    if (!token) throw new Error("no refresh cookie");
    const { user, tokens } = await refresh(token);
    if (isAdmin && user.role !== "ADMIN") throw new Error("not admin");
    const res = redirectTo(next);
    setAuthCookies(res, tokens);
    return res;
  } catch {
    // Admin pages go to the login page; customer pages simply continue as a guest.
    const res = redirectTo(isAdmin ? `/admin/login?next=${encodeURIComponent(next)}` : next);
    clearAuthCookies(res);
    return res;
  }
}

/**
 * Relative redirect: inside Docker, req.url is the container's internal address
 * (0.0.0.0:3000), not the one the browser uses.
 */
function redirectTo(path: string) {
  return new NextResponse(null, { status: 307, headers: { location: path, "cache-control": "no-store" } });
}
