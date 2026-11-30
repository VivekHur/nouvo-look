import { describe, expect, it } from "vitest";
import { formatSizes, normalizeEuSizes, normalizeLetterSizes, toggleSize, LETTER_SIZES } from "@/lib/sizes";
import { endOfDayMuExclusive, startOfDayMu, toMuDay, toMuEndDay } from "@/lib/dates";
import { cleanMeasurements } from "@/lib/measurements";
import { formatOrderNumber, formatRs } from "@/lib/money";

describe("sizes", () => {
  it("accepts one size or two neighbours, in canonical order", () => {
    expect(normalizeLetterSizes([])).toEqual([]);
    expect(normalizeLetterSizes(["M"])).toEqual(["M"]);
    expect(normalizeLetterSizes(["M", "S"])).toEqual(["S", "M"]);
    expect(normalizeEuSizes([38, 36])).toEqual([36, 38]);
  });
  it("rejects non-neighbours, unknown sizes and more than two", () => {
    expect(normalizeLetterSizes(["XS", "M"])).toBeNull();
    expect(normalizeLetterSizes(["XXL"])).toBeNull();
    expect(normalizeLetterSizes(["S", "M", "L"])).toBeNull();
    expect(normalizeEuSizes([36, 40])).toBeNull();
    expect(normalizeEuSizes([37])).toBeNull();
  });
  it("toggling keeps the selection valid", () => {
    expect(toggleSize(["S"], "M", LETTER_SIZES)).toEqual(["S", "M"]);
    expect(toggleSize(["S"], "L", LETTER_SIZES)).toEqual(["L"]);
    expect(toggleSize(["S", "M"], "S", LETTER_SIZES)).toEqual(["M"]);
    expect(toggleSize(["S", "M"], "L", LETTER_SIZES)).toEqual(["L"]);
  });
  it("formats", () => {
    expect(formatSizes(["S", "M"])).toBe("S/M");
    expect(formatSizes([38])).toBe("38");
  });
});

describe("Mauritius dates", () => {
  it("a day starts at 00:00 Mauritius time (20:00 UTC the day before)", () => {
    expect(startOfDayMu("2026-12-10").toISOString()).toBe("2026-12-09T20:00:00.000Z");
    expect(endOfDayMuExclusive("2026-12-10").toISOString()).toBe("2026-12-10T20:00:00.000Z");
  });
  it("round-trips for date inputs", () => {
    expect(toMuDay(startOfDayMu("2026-12-10"))).toBe("2026-12-10");
    expect(toMuEndDay(endOfDayMuExclusive("2026-12-31"))).toBe("2026-12-31");
    expect(toMuDay(new Date("2026-12-09T21:30:00Z"))).toBe("2026-12-10"); // 01:30 in Mauritius
  });
  it("rejects bad input", () => {
    expect(() => startOfDayMu("10/12/2026")).toThrow();
  });
});

describe("measurements", () => {
  it("keeps only the category's fields with sensible values, rounded to 0.5 cm", () => {
    expect(cleanMeasurements({ bust: 88.3, waist: 70, length: -1, hips: "90", inseam: 999 }, ["bust", "length", "hips", "inseam"])).toEqual({
      bust: 88.5,
    });
  });
});

describe("money", () => {
  it("formats rupees and order numbers", () => {
    expect(formatRs(1250)).toBe("Rs 1,250");
    expect(formatRs(0)).toBe("Rs 0");
    expect(formatOrderNumber(123)).toBe("NL-000123");
  });
});
