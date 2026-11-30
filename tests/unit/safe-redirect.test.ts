import { describe, expect, it } from "vitest";
import { safeAdminPath, safeLocalPath } from "@/lib/safe-redirect";

describe("safeAdminPath", () => {
  it("keeps admin paths", () => {
    expect(safeAdminPath("/admin/products?page=2")).toBe("/admin/products?page=2");
  });
  it("blocks external and non-admin targets", () => {
    for (const bad of [null, "", "https://evil.com", "//evil.com", "/shop", "/admin\\..\\x", "/admin/login"]) {
      expect(safeAdminPath(bad)).toBe("/admin");
    }
  });
});

describe("safeLocalPath", () => {
  it("keeps local paths and rejects everything else", () => {
    expect(safeLocalPath("/fr/account?x=1")).toBe("/fr/account?x=1");
    for (const bad of [null, "", "https://evil.com", "//evil.com", "fr/account", "/\\evil", "/session/refresh"]) {
      expect(safeLocalPath(bad)).toBe("/");
    }
  });
});
