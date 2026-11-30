export const LETTER_SIZES = ["XS", "S", "M", "L", "XL"] as const;
export const EU_SIZES = [34, 36, 38, 40, 42, 44, 46] as const;

export type LetterSize = (typeof LETTER_SIZES)[number];
export type EuSize = (typeof EU_SIZES)[number];

/**
 * A product can have 0, 1 or 2 sizes per system; two must be adjacent (e.g. S/M, 36/38).
 * Returns the sizes in canonical order, or null if the combination isn't allowed.
 */
function normalize<T>(values: readonly T[], scale: readonly T[]): T[] | null {
  const idx = [...new Set(values)].map((v) => scale.indexOf(v)).sort((a, b) => a - b);
  if (idx.some((i) => i < 0) || idx.length > 2) return null;
  if (idx.length === 2 && idx[1] - idx[0] !== 1) return null;
  return idx.map((i) => scale[i]);
}

export const normalizeLetterSizes = (v: readonly string[]) => normalize(v as LetterSize[], LETTER_SIZES);
export const normalizeEuSizes = (v: readonly number[]) => normalize(v as EuSize[], EU_SIZES);

/** "S/M", "38", or "" */
export function formatSizes(values: readonly (string | number)[]): string {
  return values.join("/");
}

/**
 * For size pickers: toggling a size keeps the selection valid
 * (picking a non-adjacent size starts a new selection).
 */
export function toggleSize<T>(current: readonly T[], value: T, scale: readonly T[]): T[] {
  if (current.includes(value)) return current.filter((v) => v !== value);
  const next = normalize([...current, value], scale);
  return next ?? [value];
}
