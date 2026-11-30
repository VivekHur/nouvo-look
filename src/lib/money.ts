/** Formats whole rupees: en "Rs 1,250", fr "Rs 1 250". */
export function formatRs(amount: number, locale: string = "en"): string {
  const n = amount.toLocaleString(locale === "fr" ? "fr-FR" : "en-US");
  return `Rs ${n.replace(/ /g, " ")}`;
}

/** Order number as shown to people, e.g. 123 → "NL-000123". */
export function formatOrderNumber(n: number): string {
  return `NL-${String(n).padStart(6, "0")}`;
}
