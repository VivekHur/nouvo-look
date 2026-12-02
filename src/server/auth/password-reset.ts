import { randomBytes } from "node:crypto";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { z } from "@/server/http/zod";
import { sendPasswordResetEmail } from "@/server/email/password-reset";
import { hashPassword, MIN_PASSWORD_LENGTH } from "./password";
import { hashToken, normalizeEmail } from "./service";

/**
 * "Forgot password" for customer accounts. The request always answers the same way
 * (so it never reveals whether an email has an account). Links are single-use, valid
 * 1 hour; using one revokes all the customer's sessions. The admin resets via .env.
 */
export const RESET_TTL_MS = 60 * 60_000;

export const ForgotPasswordBody = z
  .object({ email: z.string().trim().email().max(254), locale: z.enum(["en", "fr"]).default("en") })
  .openapi("ForgotPasswordBody");

export const ResetPasswordBody = z
  .object({
    token: z.string().min(20).max(200),
    password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`).max(200),
  })
  .openapi("ResetPasswordBody");

export async function requestPasswordReset(emailInput: string, locale: "en" | "fr") {
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(emailInput) } });
  if (!user || user.role !== "CUSTOMER") return;
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    // Only the newest link works.
    prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } }),
  ]);
  await sendPasswordResetEmail({ email: user.email, name: user.name }, token, user.preferredLocale === "fr" || locale === "fr" ? "fr" : "en");
}

export async function resetPassword(token: string, password: string) {
  const now = new Date();
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  const invalid = () => new ApiError(400, "BAD_REQUEST", "This link is invalid or has expired. Please ask for a new one.");
  if (!record || record.usedAt || record.expiresAt <= now) throw invalid();
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: now } });
    if (claimed.count !== 1) throw invalid();
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
    await tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: now } });
  });
}
