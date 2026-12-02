import { NextResponse } from "next/server";
import { ResetPasswordBody, resetPassword } from "@/server/auth/password-reset";
import { assertSameOrigin } from "@/server/http/auth";
import { handler, parseJson } from "@/server/http/handler";

/** Sets a new password with a reset link's token (single use). Logs out all devices. */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const { token, password } = await parseJson(req, ResetPasswordBody);
  await resetPassword(token, password);
  return NextResponse.json({ ok: true });
});
