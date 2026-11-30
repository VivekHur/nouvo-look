/** Measurement fields (centimetres) a category can use. */
export const MEASUREMENT_FIELDS = ["bust", "waist", "hips", "length", "inseam", "shoulders", "sleeve"] as const;
export type MeasurementField = (typeof MEASUREMENT_FIELDS)[number];

export const MEASUREMENT_LABELS: Record<MeasurementField, { en: string; fr: string }> = {
  bust: { en: "Bust", fr: "Poitrine" },
  waist: { en: "Waist", fr: "Taille" },
  hips: { en: "Hips", fr: "Hanches" },
  length: { en: "Length", fr: "Longueur" },
  inseam: { en: "Inseam", fr: "Entrejambe" },
  shoulders: { en: "Shoulders", fr: "Épaules" },
  sleeve: { en: "Sleeve", fr: "Manche" },
};

export type Measurements = Partial<Record<MeasurementField, number>>;

export const MAX_MEASUREMENT_CM = 300;

/** Keeps only the fields the category uses, with valid values (rounded to 0.5 cm). */
export function cleanMeasurements(input: Record<string, unknown>, allowed: readonly string[]): Measurements {
  const out: Measurements = {};
  for (const field of allowed) {
    const v = input[field];
    if (typeof v === "number" && Number.isFinite(v) && v > 0 && v <= MAX_MEASUREMENT_CM) {
      out[field as MeasurementField] = Math.round(v * 2) / 2;
    }
  }
  return out;
}
