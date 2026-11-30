import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { signAccessToken } from "@/server/auth/jwt";
import { makeRequest } from "../helpers";

describe("route guard (proxy)", () => {
  it("redirects anonymous visitors from /admin to the login page", async () => {
    const res = await proxy(makeRequest("/admin/settings"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/admin/login?next=%2Fadmin%2Fsettings");
  });

  it("tries a silent refresh when only the refresh cookie is present", async () => {
    const res = await proxy(makeRequest("/admin", { cookies: { nl_refresh: "abc" } }));
    expect(res.headers.get("location")).toContain("/session/refresh?next=%2Fadmin");
  });

  it("lets the admin through", async () => {
    const token = await signAccessToken({ sub: "u1", role: "ADMIN" });
    const res = await proxy(makeRequest("/admin", { cookies: { nl_access: token } }));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends customers to the login page", async () => {
    const token = await signAccessToken({ sub: "u2", role: "CUSTOMER" });
    const res = await proxy(makeRequest("/admin", { cookies: { nl_access: token } }));
    expect(res.headers.get("location")).toContain("/admin/login");
  });

  it("returns 401/403 JSON for the admin API", async () => {
    expect((await proxy(makeRequest("/api/v1/admin/summary"))).status).toBe(401);
    const token = await signAccessToken({ sub: "u2", role: "CUSTOMER" });
    const res = await proxy(makeRequest("/api/v1/admin/summary", { headers: { authorization: `Bearer ${token}` } }));
    expect(res.status).toBe(403);
  });

  it("leaves the login page public", async () => {
    const res = await proxy(makeRequest("/admin/login"));
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("language routing", () => {
  it("sends visitors from / to their language", async () => {
    const en = await proxy(makeRequest("/"));
    expect(en.headers.get("location")).toMatch(/\/en$/);
    const fr = await proxy(makeRequest("/", { headers: { "accept-language": "fr-MU,fr;q=0.9,en;q=0.5" } }));
    expect(fr.headers.get("location")).toMatch(/\/fr$/);
  });

  it("remembers the chosen language (cookie)", async () => {
    const res = await proxy(makeRequest("/", { cookies: { NEXT_LOCALE: "fr" } }));
    expect(res.headers.get("location")).toMatch(/\/fr$/);
  });

  it("adds the language to paths without one", async () => {
    const res = await proxy(makeRequest("/product/abc"));
    expect(res.headers.get("location")).toMatch(/\/en\/product\/abc$/);
  });

  it("leaves localized pages alone and still guards the admin", async () => {
    const ok = await proxy(makeRequest("/fr/product/abc"));
    expect(ok.headers.get("location")).toBeNull();
    const admin = await proxy(makeRequest("/admin"));
    expect(admin.headers.get("location")).toContain("/admin/login");
  });
});

describe("customer session refresh", () => {
  it("refreshes an expired customer session on a localized page", async () => {
    const res = await proxy(makeRequest("/fr/account", { cookies: { nl_refresh: "abc" } }));
    expect(res.headers.get("location")).toContain("/session/refresh?next=%2Ffr%2Faccount");
  });
  it("does nothing for guests or valid sessions", async () => {
    expect((await proxy(makeRequest("/fr/account"))).headers.get("location")).toBeNull();
    const token = await signAccessToken({ sub: "u2", role: "CUSTOMER" });
    expect((await proxy(makeRequest("/fr/account", { cookies: { nl_access: token, nl_refresh: "abc" } }))).headers.get("location")).toBeNull();
  });
});
