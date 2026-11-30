import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/server/auth/cookies";
import { clearAuthCookies, setAuthCookies } from "@/server/auth/respond";
import { refresh } from "@/server/auth/service";
import { safeAdminPath } from "@/lib/safe-redirect";

/** Silent session refresh during page navigation (the access token lasts 15 min). */
export async function GET(req: NextRequest) {
  const next = safeAdminPath(req.nextUrl.searchParams.get("next"));
  const token = req.cookies.get(REFRESH_COOKIE)?.value;
  try {
    if (!token) throw new Error("no refresh cookie");
    const { user, tokens } = await refresh(token);
    if (user.role !== "ADMIN") throw new Error("not admin");
    const res = redirectTo(next);
    setAuthCookies(res, tokens);
    return res;
  } catch {
    const res = redirectTo(`/admin/login?next=${encodeURIComponent(next)}`);
    clearAuthCookies(res);
    return res;
  }
}

/**
 * Relative redirect: inside Docker, req.url is the container's internal address
 * (0.0.0.0:3000), not the one the browser uses.
 */
function redirectTo(path: string) {
  return new NextResponse(null, { status: 307, headers: { location: path } });
}
