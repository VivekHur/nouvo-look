/**
 * Mauritius is UTC+4 all year (no daylight saving). Discount dates are entered
 * as calendar days in Mauritius time: start = 00:00 that day, end = the whole
 * end day (stored as 00:00 the next day, exclusive).
 */
const MU_OFFSET = "+04:00";
const DAY_MS = 86_400_000;
const OFFSET_MS = 4 * 3_600_000;

const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export function startOfDayMu(day: string): Date {
  if (!isDay(day)) throw new Error(`Invalid date: ${day}`);
  return new Date(`${day}T00:00:00${MU_OFFSET}`);
}

export function endOfDayMuExclusive(day: string): Date {
  return new Date(startOfDayMu(day).getTime() + DAY_MS);
}

/** Calendar day in Mauritius (YYYY-MM-DD) for a timestamp. */
export function toMuDay(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** Inverse of endOfDayMuExclusive, for showing an end date in a date input. */
export function toMuEndDay(exclusiveEnd: Date): string {
  return toMuDay(new Date(exclusiveEnd.getTime() - 1));
}

export function todayMu(now = new Date()): string {
  return toMuDay(now);
}
