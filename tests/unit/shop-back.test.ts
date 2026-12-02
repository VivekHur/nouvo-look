import { describe, expect, it } from "vitest";
import { shopBackSearch } from "@/server/services/shop";
import { shopSearch } from "@/lib/shop-url";

describe("back to shop keeps filters", () => {
  it("round-trips the shop query", () => {
    const from = shopSearch({ category: "dresses", size: ["S", "M"], eu: [38], min: 100, max: 900, sale: true, sort: "price_asc", q: "linen", page: 2 });
    expect(shopBackSearch(from)).toBe(from);
    expect(shopBackSearch(from.slice(1))).toBe(from);
  });
  it("drops invalid values and anything that isn't a shop filter", () => {
    expect(shopBackSearch("?size=S&eu=37&sort=evil&redirect=https://evil.example")).toBe("?size=S");
    expect(shopBackSearch("?size=XXL,S")).toBe("");
    expect(shopBackSearch("https://evil.example/?q=x")).toBe("");
    expect(shopBackSearch("//evil.example")).toBe("");
  });
  it("is empty without a value", () => {
    expect(shopBackSearch(undefined)).toBe("");
    expect(shopBackSearch("")).toBe("");
  });
});
