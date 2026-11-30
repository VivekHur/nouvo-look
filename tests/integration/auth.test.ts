import { beforeEach, describe, expect, it } from "vitest";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { POST as refreshRoute } from "@/app/api/v1/auth/refresh/route";
import { POST as logoutRoute } from "@/app/api/v1/auth/logout/route";
import { GET as meRoute } from "@/app/api/v1/auth/me/route";
import { GET as adminSummaryRoute } from "@/app/api/v1/admin/summary/route";
import { prisma } from "@/server/db";
import { cookiesFrom, createUser, makeRequest, noCtx, resetDb } from "../helpers";

const ADMIN = { email: "owner@nouvolook.test", password: "correct-horse-battery" };
let ipCounter = 0;
const freshIp = () => ({ "x-forwarded-for": `10.0.0.${++ipCounter}` });

async function tokenLogin(email = ADMIN.email, password = ADMIN.password) {
  const res = await loginRoute(
    makeRequest("/api/v1/auth/login", {
      method: "POST",
      body: { email, password },
      headers: { "x-auth-mode": "token", ...freshIp() },
    }),
    noCtx,
  );
  return { res, body: await res.json() };
}

beforeEach(async () => {
  await resetDb();
  await createUser({ ...ADMIN, role: "ADMIN" });
});

describe("POST /auth/login", () => {
  it("website mode: sets httpOnly cookies and returns no tokens in the body", async () => {
    const res = await loginRoute(
      makeRequest("/api/v1/auth/login", { method: "POST", body: ADMIN, headers: freshIp() }),
      noCtx,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user).toMatchObject({ email: ADMIN.email, role: "ADMIN" });
    expect(body.accessToken).toBeUndefined();
    const setCookies = res.headers.getSetCookie().join("\n");
    expect(setCookies).toMatch(/nl_access=.+HttpOnly/i);
    expect(setCookies).toMatch(/nl_refresh=.+HttpOnly/i);
  });

  it("token mode: returns tokens in the body for mobile apps", async () => {
    const { res, body } = await tokenLogin();
    expect(res.status).toBe(200);
    expect(body.accessToken).toBeTypeOf("string");
    expect(body.refreshToken).toBeTypeOf("string");
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it("is case-insensitive on email", async () => {
    const { res } = await tokenLogin(ADMIN.email.toUpperCase());
    expect(res.status).toBe(200);
  });

  it("rejects a wrong password and an unknown email with the same message", async () => {
    const a = await tokenLogin(ADMIN.email, "wrong-password");
    const b = await tokenLogin("nobody@nouvolook.test", "whatever-123");
    expect(a.res.status).toBe(401);
    expect(b.res.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it("validates input", async () => {
    const res = await loginRoute(
      makeRequest("/api/v1/auth/login", { method: "POST", body: { email: "not-an-email" }, headers: freshIp() }),
      noCtx,
    );
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("rate-limits repeated attempts from the same IP + email", async () => {
    const headers = { "x-forwarded-for": "192.168.50.50" };
    const attempt = () =>
      loginRoute(
        makeRequest("/api/v1/auth/login", {
          method: "POST",
          body: { email: ADMIN.email, password: "nope-nope" },
          headers,
        }),
        noCtx,
      );
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });

  it("blocks cross-site login attempts from browsers", async () => {
    const res = await loginRoute(
      makeRequest("/api/v1/auth/login", {
        method: "POST",
        body: ADMIN,
        headers: { origin: "https://evil.example", ...freshIp() },
      }),
      noCtx,
    );
    expect(res.status).toBe(403);
  });
});

describe("GET /auth/me", () => {
  it("works with a Bearer token", async () => {
    const { body } = await tokenLogin();
    const res = await meRoute(
      makeRequest("/api/v1/auth/me", { headers: { authorization: `Bearer ${body.accessToken}` } }),
      noCtx,
    );
    expect(res.status).toBe(200);
    expect((await res.json()).user.email).toBe(ADMIN.email);
  });

  it("works with the website cookie", async () => {
    const login = await loginRoute(
      makeRequest("/api/v1/auth/login", { method: "POST", body: ADMIN, headers: freshIp() }),
      noCtx,
    );
    const res = await meRoute(makeRequest("/api/v1/auth/me", { cookies: cookiesFrom(login) }), noCtx);
    expect(res.status).toBe(200);
  });

  it("returns 401 when not logged in", async () => {
    const res = await meRoute(makeRequest("/api/v1/auth/me"), noCtx);
    expect(res.status).toBe(401);
  });
});

describe("POST /auth/refresh", () => {
  it("rotates the refresh token", async () => {
    const { body: first } = await tokenLogin();
    const res = await refreshRoute(
      makeRequest("/api/v1/auth/refresh", { method: "POST", body: { refreshToken: first.refreshToken } }),
      noCtx,
    );
    expect(res.status).toBe(200);
    const second = await res.json();
    expect(second.refreshToken).toBeTypeOf("string");
    expect(second.refreshToken).not.toBe(first.refreshToken);
  });

  it("detects reuse of an old refresh token and revokes all sessions", async () => {
    const { body: first } = await tokenLogin();
    const rotated = await (
      await refreshRoute(
        makeRequest("/api/v1/auth/refresh", { method: "POST", body: { refreshToken: first.refreshToken } }),
        noCtx,
      )
    ).json();

    // An attacker replays the old token.
    const replay = await refreshRoute(
      makeRequest("/api/v1/auth/refresh", { method: "POST", body: { refreshToken: first.refreshToken } }),
      noCtx,
    );
    expect(replay.status).toBe(401);

    // The legitimate newer token is now revoked too.
    const afterwards = await refreshRoute(
      makeRequest("/api/v1/auth/refresh", { method: "POST", body: { refreshToken: rotated.refreshToken } }),
      noCtx,
    );
    expect(afterwards.status).toBe(401);
  });

  it("rejects an expired refresh token", async () => {
    const { body } = await tokenLogin();
    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await refreshRoute(
      makeRequest("/api/v1/auth/refresh", { method: "POST", body: { refreshToken: body.refreshToken } }),
      noCtx,
    );
    expect(res.status).toBe(401);
  });
});

describe("POST /auth/logout", () => {
  it("revokes the refresh token and clears cookies", async () => {
    const { body } = await tokenLogin();
    const res = await logoutRoute(
      makeRequest("/api/v1/auth/logout", { method: "POST", body: { refreshToken: body.refreshToken } }),
      noCtx,
    );
    expect(res.status).toBe(204);
    expect(res.headers.getSetCookie().join("\n")).toMatch(/nl_access=;/);

    const again = await refreshRoute(
      makeRequest("/api/v1/auth/refresh", { method: "POST", body: { refreshToken: body.refreshToken } }),
      noCtx,
    );
    expect(again.status).toBe(401);
  });
});

describe("admin API protection", () => {
  it("allows the admin", async () => {
    const { body } = await tokenLogin();
    const res = await adminSummaryRoute(
      makeRequest("/api/v1/admin/summary", { headers: { authorization: `Bearer ${body.accessToken}` } }),
      noCtx,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ products: 0, openOrders: 0 });
  });

  it("forbids customers and anonymous users", async () => {
    await createUser({ email: "customer@nouvolook.test", password: "customer-pass-1", role: "CUSTOMER" });
    const { body } = await tokenLogin("customer@nouvolook.test", "customer-pass-1");
    const asCustomer = await adminSummaryRoute(
      makeRequest("/api/v1/admin/summary", { headers: { authorization: `Bearer ${body.accessToken}` } }),
      noCtx,
    );
    expect(asCustomer.status).toBe(403);
    const anon = await adminSummaryRoute(makeRequest("/api/v1/admin/summary"), noCtx);
    expect(anon.status).toBe(401);
  });
});
