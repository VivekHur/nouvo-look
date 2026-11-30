import { NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/server/auth/cookies";
import { RefreshBody } from "@/server/auth/schemas";
import { clearAuthCookies } from "@/server/auth/respond";
import { logout } from "@/server/auth/service";
import { assertSameOrigin } from "@/server/http/auth";
import { handler, parseJson } from "@/server/http/handler";

export const POST = handler(async (req) => {
  const body = await parseJson(req, RefreshBody);
  if (!body.refreshToken) assertSameOrigin(req);
  await logout(body.refreshToken ?? req.cookies.get(REFRESH_COOKIE)?.value);
  const res = new NextResponse(null, { status: 204 });
  clearAuthCookies(res);
  return res;
});
