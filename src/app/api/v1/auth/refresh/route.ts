import { REFRESH_COOKIE } from "@/server/auth/cookies";
import { RefreshBody } from "@/server/auth/schemas";
import { authResponse, clearAuthCookies } from "@/server/auth/respond";
import { AuthError, refresh } from "@/server/auth/service";
import { assertSameOrigin } from "@/server/http/auth";
import { errorResponse, ApiError } from "@/server/http/errors";
import { handler, parseJson } from "@/server/http/handler";

export const POST = handler(async (req) => {
  const body = await parseJson(req, RefreshBody);
  const tokenMode = Boolean(body.refreshToken);
  if (!tokenMode) assertSameOrigin(req);
  const token = body.refreshToken ?? req.cookies.get(REFRESH_COOKIE)?.value;
  if (!token) throw new ApiError(401, "INVALID_REFRESH_TOKEN", "Session expired, please log in again");

  try {
    const { user, tokens } = await refresh(token);
    return authResponse(user, tokens, tokenMode);
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    const res = errorResponse(new ApiError(401, e.code, e.message));
    if (!tokenMode) clearAuthCookies(res);
    return res;
  }
});
