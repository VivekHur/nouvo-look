import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken, verifyAccessToken } from "@/server/auth/jwt";

describe("access tokens", () => {
  it("round-trips the user id and role", async () => {
    const token = await signAccessToken({ sub: "user_1", role: "ADMIN" });
    expect(await verifyAccessToken(token)).toEqual({ sub: "user_1", role: "ADMIN" });
  });

  it("rejects an expired token", async () => {
    const past = new Date(Date.now() - (ACCESS_TOKEN_TTL_SECONDS + 60) * 1000);
    const token = await signAccessToken({ sub: "user_1", role: "ADMIN" }, past);
    expect(await verifyAccessToken(token)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await signAccessToken({ sub: "user_1", role: "CUSTOMER" });
    const [h, , s] = token.split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ sub: "user_1", role: "ADMIN", typ: "access" })).toString(
      "base64url",
    );
    expect(await verifyAccessToken(`${h}.${forgedPayload}.${s}`)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const token = await new SignJWT({ role: "ADMIN", typ: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setExpirationTime("10m")
      .sign(new TextEncoder().encode("another-secret-another-secret-another-secret"));
    expect(await verifyAccessToken(token)).toBeNull();
  });

  it("rejects empty and garbage input", async () => {
    expect(await verifyAccessToken(undefined)).toBeNull();
    expect(await verifyAccessToken("not-a-jwt")).toBeNull();
  });
});
