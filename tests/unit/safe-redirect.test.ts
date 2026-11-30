import { describe, expect, it } from "vitest";
import { safeAdminPath } from "@/lib/safe-redirect";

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
