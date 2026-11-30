import { SignJWT, jwtVerify } from "jose";

/**
 * Access tokens: short-lived JWTs (HS256). Kept free of DB/Node-only imports
 * so the proxy (route guard) can verify them too.
 */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

export type AccessClaims = { sub: string; role: "ADMIN" | "CUSTOMER" };

function key(secret = process.env.JWT_SECRET) {
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET is missing or too short");
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(claims: AccessClaims, now = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ role: claims.role, typ: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt(iat)
    .setExpirationTime(iat + ACCESS_TOKEN_TTL_SECONDS)
    .sign(key());
}

/** Returns the claims, or null if the token is missing, invalid or expired. */
export async function verifyAccessToken(token: string | undefined | null): Promise<AccessClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (payload.typ !== "access" || typeof payload.sub !== "string") return null;
    if (payload.role !== "ADMIN" && payload.role !== "CUSTOMER") return null;
    return { sub: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}
