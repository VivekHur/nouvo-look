import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/server/db";
import type { Role, User } from "@/generated/prisma/client";
import { getDummyHash, hashPassword, verifyPassword } from "./password";
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from "./jwt";
import { REFRESH_TOKEN_TTL_DAYS } from "./cookies";

export type PublicUser = { id: string; email: string; name: string; phone: string | null; role: Role };

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresAt: Date;
};

export class AuthError extends Error {
  constructor(
    public code: "INVALID_CREDENTIALS" | "INVALID_REFRESH_TOKEN" | "EMAIL_TAKEN",
    message: string,
  ) {
    super(message);
  }
}

export function toPublicUser(u: User): PublicUser {
  return { id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role };
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function issueTokens(user: User, now = new Date()): Promise<TokenPair> {
  const refreshToken = randomBytes(32).toString("base64url");
  const refreshTokenExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_DAYS * 86400_000);
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: refreshTokenExpiresAt },
  });
  const accessToken = await signAccessToken({ sub: user.id, role: user.role }, now);
  return { accessToken, refreshToken, accessTokenExpiresIn: ACCESS_TOKEN_TTL_SECONDS, refreshTokenExpiresAt };
}

export async function login(email: string, password: string): Promise<{ user: PublicUser; tokens: TokenPair }> {
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
  if (!user) {
    await verifyPassword(await getDummyHash(), password); // similar timing
    throw new AuthError("INVALID_CREDENTIALS", "Incorrect email or password");
  }
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw new AuthError("INVALID_CREDENTIALS", "Incorrect email or password");
  }
  return { user: toPublicUser(user), tokens: await issueTokens(user) };
}

/**
 * Exchanges a refresh token for a new pair (rotation).
 * Re-using an already-rotated token revokes all of that user's sessions.
 */
export async function refresh(refreshToken: string): Promise<{ user: PublicUser; tokens: TokenPair }> {
  const now = new Date();
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: true },
  });
  if (!stored) throw new AuthError("INVALID_REFRESH_TOKEN", "Session expired, please log in again");

  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    throw new AuthError("INVALID_REFRESH_TOKEN", "Session expired, please log in again");
  }
  if (stored.expiresAt <= now) throw new AuthError("INVALID_REFRESH_TOKEN", "Session expired, please log in again");

  // Atomic claim so two parallel refreshes can't both succeed.
  const claimed = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: now },
  });
  if (claimed.count !== 1) throw new AuthError("INVALID_REFRESH_TOKEN", "Session expired, please log in again");

  return { user: toPublicUser(stored.user), tokens: await issueTokens(stored.user, now) };
}

/** Creates a customer account and logs it in. */
export async function register(input: { name: string; email: string; password: string; phone?: string }) {
  const email = normalizeEmail(input.email);
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new AuthError("EMAIL_TAKEN", "An account with this email already exists. Please log in.");
  }
  const user = await prisma.user
    .create({
      data: { email, name: input.name, phone: input.phone || null, role: "CUSTOMER", passwordHash: await hashPassword(input.password) },
    })
    .catch(() => {
      throw new AuthError("EMAIL_TAKEN", "An account with this email already exists. Please log in.");
    });
  return { user: toPublicUser(user), tokens: await issueTokens(user) };
}

export async function logout(refreshToken: string | undefined | null): Promise<void> {
  if (!refreshToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? toPublicUser(user) : null;
}
