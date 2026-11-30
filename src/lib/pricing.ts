/**
 * Pricing rules. Pure functions (no DB) so they can be unit-tested and reused
 * for display previews; the server is always the source of truth for real totals.
 * All amounts are whole Mauritian rupees.
 */
export type DiscountType = "NONE" | "SALE_PRICE" | "PERCENT";

export type PricedItem = {
  price: number;
  discountType: DiscountType;
  discountValue: number | null;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
};

export type PriceResult = {
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  onSale: boolean;
};

export const MAX_PRICE = 1_000_000;
export const MAX_PERCENT = 90;

/** Problems with a discount configuration (empty when valid). */
export function discountProblems(p: PricedItem): string[] {
  if (p.discountType === "NONE") return [];
  const problems: string[] = [];
  const v = p.discountValue;
  if (v === null || !Number.isInteger(v)) {
    problems.push("Enter a discount value");
  } else if (p.discountType === "SALE_PRICE" && (v < 1 || v >= p.price)) {
    problems.push("The sale price must be lower than the price");
  } else if (p.discountType === "PERCENT" && (v < 1 || v > MAX_PERCENT)) {
    problems.push(`The percentage must be between 1 and ${MAX_PERCENT}`);
  }
  if (p.discountStartsAt && p.discountEndsAt && p.discountEndsAt <= p.discountStartsAt) {
    problems.push("The discount end date must be after the start date");
  }
  return problems;
}

/** Is the discount in effect at `now`? (start inclusive, end exclusive) */
export function isDiscountActive(p: PricedItem, now: Date): boolean {
  if (p.discountType === "NONE" || discountProblems(p).length) return false;
  if (p.discountStartsAt && now < p.discountStartsAt) return false;
  if (p.discountEndsAt && now >= p.discountEndsAt) return false;
  return true;
}

/** Percentage of a price, rounded half-up to the nearest rupee. */
export function percentOf(price: number, percent: number): number {
  return Math.floor((price * percent + 50) / 100);
}

export function computePrice(p: PricedItem, now: Date = new Date()): PriceResult {
  const originalPrice = p.price;
  if (!isDiscountActive(p, now)) {
    return { originalPrice, finalPrice: originalPrice, discountAmount: 0, onSale: false };
  }
  const discountAmount =
    p.discountType === "SALE_PRICE" ? originalPrice - p.discountValue! : percentOf(originalPrice, p.discountValue!);
  return { originalPrice, finalPrice: originalPrice - discountAmount, discountAmount, onSale: discountAmount > 0 };
}

export type OrderTotals = { subtotal: number; discountTotal: number; deliveryFee: number; total: number };

/**
 * subtotal = sum of the items' final prices (what the customer pays for items)
 * discountTotal = sum of discounts (for display/records)
 * total = subtotal + delivery fee
 */
export function computeOrderTotals(
  items: Array<Pick<PriceResult, "finalPrice" | "discountAmount">>,
  deliveryFee: number,
): OrderTotals {
  const subtotal = items.reduce((s, i) => s + i.finalPrice, 0);
  const discountTotal = items.reduce((s, i) => s + i.discountAmount, 0);
  return { subtotal, discountTotal, deliveryFee, total: subtotal + deliveryFee };
}
