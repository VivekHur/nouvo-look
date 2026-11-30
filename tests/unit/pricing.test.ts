import { describe, expect, it } from "vitest";
import { computeOrderTotals, computePrice, discountProblems, isDiscountActive, percentOf, type PricedItem } from "@/lib/pricing";

const base: PricedItem = { price: 450, discountType: "NONE", discountValue: null, discountStartsAt: null, discountEndsAt: null };
const now = new Date("2026-12-10T12:00:00+04:00");

describe("computePrice", () => {
  it("no discount: final = original", () => {
    expect(computePrice(base, now)).toEqual({ originalPrice: 450, finalPrice: 450, discountAmount: 0, onSale: false });
  });

  it("sale price", () => {
    expect(computePrice({ ...base, discountType: "SALE_PRICE", discountValue: 300 }, now)).toEqual({
      originalPrice: 450,
      finalPrice: 300,
      discountAmount: 150,
      onSale: true,
    });
  });

  it("percentage, rounded half-up to the nearest rupee", () => {
    // 15% of 450 = 67.5 → 68 → final 382
    expect(computePrice({ ...base, discountType: "PERCENT", discountValue: 15 }, now)).toMatchObject({
      finalPrice: 382,
      discountAmount: 68,
    });
    // 10% of 455 = 45.5 → 46; 10% of 454 = 45.4 → 45
    expect(percentOf(455, 10)).toBe(46);
    expect(percentOf(454, 10)).toBe(45);
    expect(percentOf(999, 33)).toBe(330); // 329.67 → 330
  });

  it("ignores an invalid discount instead of selling at a wrong price", () => {
    expect(computePrice({ ...base, discountType: "SALE_PRICE", discountValue: 500 }, now).finalPrice).toBe(450);
    expect(computePrice({ ...base, discountType: "SALE_PRICE", discountValue: 450 }, now).finalPrice).toBe(450);
    expect(computePrice({ ...base, discountType: "PERCENT", discountValue: 95 }, now).finalPrice).toBe(450);
    expect(computePrice({ ...base, discountType: "PERCENT", discountValue: null }, now).finalPrice).toBe(450);
  });
});

describe("discount dates", () => {
  const d = { ...base, discountType: "PERCENT" as const, discountValue: 10 };
  const start = new Date("2026-12-10T00:00:00+04:00");
  const end = new Date("2026-12-12T00:00:00+04:00");

  it("start is inclusive, end is exclusive", () => {
    const w = { ...d, discountStartsAt: start, discountEndsAt: end };
    expect(isDiscountActive(w, new Date(start.getTime() - 1))).toBe(false);
    expect(isDiscountActive(w, start)).toBe(true);
    expect(isDiscountActive(w, new Date(end.getTime() - 1))).toBe(true);
    expect(isDiscountActive(w, end)).toBe(false);
  });

  it("open-ended windows", () => {
    expect(isDiscountActive({ ...d, discountStartsAt: start }, new Date("2030-01-01"))).toBe(true);
    expect(isDiscountActive({ ...d, discountEndsAt: end }, new Date("2020-01-01"))).toBe(true);
  });

  it("an expired discount gives the full price", () => {
    expect(computePrice({ ...d, discountEndsAt: start }, now)).toMatchObject({ finalPrice: 450, onSale: false });
  });
});

describe("discountProblems", () => {
  it("accepts valid discounts", () => {
    expect(discountProblems(base)).toEqual([]);
    expect(discountProblems({ ...base, discountType: "PERCENT", discountValue: 90 })).toEqual([]);
  });
  it("rejects invalid ones", () => {
    expect(discountProblems({ ...base, discountType: "SALE_PRICE", discountValue: 450 })).toHaveLength(1);
    expect(discountProblems({ ...base, discountType: "PERCENT", discountValue: 0 })).toHaveLength(1);
    expect(discountProblems({ ...base, discountType: "PERCENT", discountValue: 91 })).toHaveLength(1);
    expect(discountProblems({ ...base, discountType: "PERCENT", discountValue: null })).toHaveLength(1);
    const backwards = { ...base, discountType: "PERCENT" as const, discountValue: 10, discountStartsAt: new Date("2026-12-12"), discountEndsAt: new Date("2026-12-10") };
    expect(discountProblems(backwards)).toHaveLength(1);
  });
});

describe("computeOrderTotals", () => {
  it("adds item final prices and the delivery fee", () => {
    const items = [
      { finalPrice: 382, discountAmount: 68 },
      { finalPrice: 300, discountAmount: 150 },
      { finalPrice: 200, discountAmount: 0 },
    ];
    expect(computeOrderTotals(items, 100)).toEqual({ subtotal: 882, discountTotal: 218, deliveryFee: 100, total: 982 });
  });
  it("handles a free delivery fee and an empty list", () => {
    expect(computeOrderTotals([{ finalPrice: 500, discountAmount: 0 }], 0).total).toBe(500);
    expect(computeOrderTotals([], 100)).toEqual({ subtotal: 0, discountTotal: 0, deliveryFee: 100, total: 100 });
  });
});
