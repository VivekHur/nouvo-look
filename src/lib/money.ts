/** Formats whole rupees, e.g. 1250 → "Rs 1,250". */
export function formatRs(amount: number): string {
  return `Rs ${amount.toLocaleString("en-US")}`;
}

/** Order number as shown to people, e.g. 123 → "NL-000123". */
export function formatOrderNumber(n: number): string {
  return `NL-${String(n).padStart(6, "0")}`;
}
