import { NextResponse } from "next/server";
import { ForgotPasswordBody, requestPasswordReset } from "@/server/auth/password-reset";
import { assertSameOrigin } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { clientIp, handler, parseJson } from "@/server/http/handler";
import { resetLimiter } from "@/server/rate-limit";

/** Sends a reset link if the email belongs to a customer account. Always answers 202. */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const limit = resetLimiter.hit(clientIp(req));
  if (!limit.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many requests. Please try again later.", undefined, { "Retry-After": String(limit.retryAfterSeconds) });
  }
  const { email, locale } = await parseJson(req, ForgotPasswordBody);
  try {
    await requestPasswordReset(email, locale);
  } catch (e) {
    console.error("[email] Password reset email failed", e);
  }
  return NextResponse.json({ ok: true }, { status: 202 });
});
