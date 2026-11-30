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
    expect(res.headers.get("location")).toContain("/admin/session/refresh");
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
