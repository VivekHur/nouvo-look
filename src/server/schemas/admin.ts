import { z } from "@/server/http/zod";
import { EU_SIZES, LETTER_SIZES, normalizeEuSizes, normalizeLetterSizes } from "@/lib/sizes";
import { MAX_PERCENT, MAX_PRICE } from "@/lib/pricing";
import { MEASUREMENT_FIELDS } from "@/lib/measurements";
import { THEME_MODES } from "@/lib/themes";

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));
const isoDate = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

export const LetterSizesSchema = z
  .array(z.enum(LETTER_SIZES))
  .max(2)
  .transform((v, ctx) => {
    const n = normalizeLetterSizes(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Choose one letter size or two neighbouring ones (e.g. S/M)" });
      return z.NEVER;
    }
    return n;
  })
  .openapi({ example: ["S", "M"] });

export const EuSizesSchema = z
  .array(z.number().int())
  .max(2)
  .transform((v, ctx) => {
    const n = normalizeEuSizes(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: `Choose one EU size or two neighbouring ones (${EU_SIZES.join(", ")})` });
      return z.NEVER;
    }
    return n;
  })
  .openapi({ example: [36, 38] });

export const ConditionSchema = z.enum(["NEW_WITH_TAGS", "LIKE_NEW", "GOOD", "FAIR"]);
export const DiscountTypeSchema = z.enum(["NONE", "SALE_PRICE", "PERCENT"]);
export const ProductStatusSchema = z.enum(["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "HIDDEN"]);

const discountFields = {
  discountType: DiscountTypeSchema,
  discountValue: z.number().int().min(1).max(MAX_PRICE).nullable(),
  discountStartsAt: isoDate.nullable(),
  discountEndsAt: isoDate.nullable(),
};

// ------------------------------------------------------------------ Categories

export const CategoryInput = z
  .object({
    nameEn: trimmed(60).min(1, "Enter an English name"),
    nameFr: trimmed(60).min(1, "Enter a French name"),
    sortOrder: z.number().int().min(0).max(9999).default(0),
    active: z.boolean().default(true),
    measurementFields: z.array(z.enum(MEASUREMENT_FIELDS)).max(MEASUREMENT_FIELDS.length).default([]),
  })
  .openapi("CategoryInput");
export const CategoryPatch = CategoryInput.partial().openapi("CategoryPatch");

// ------------------------------------------------------------------ Products

export const ProductInput = z
  .object({
    titleEn: trimmed(120).default(""),
    titleFr: optionalText(120),
    descriptionEn: trimmed(5000).default(""),
    descriptionFr: optionalText(5000),
    categoryId: z.string().min(1).nullable().default(null),
    batchId: z.string().min(1).nullable().default(null),
    brand: optionalText(60),
    letterSizes: LetterSizesSchema.default([]),
    euSizes: EuSizesSchema.default([]),
    sizeNotes: optionalText(200),
    measurements: z.record(z.string(), z.number().positive().max(300)).default({}),
    condition: ConditionSchema.nullable().default(null),
    price: z.number().int().min(0).max(MAX_PRICE).default(0),
    discountType: discountFields.discountType.default("NONE"),
    discountValue: discountFields.discountValue.default(null),
    discountStartsAt: discountFields.discountStartsAt.default(null),
    discountEndsAt: discountFields.discountEndsAt.default(null),
  })
  .openapi("ProductInput");

export const ProductPatch = z
  .object({
    titleEn: trimmed(120),
    titleFr: optionalText(120),
    descriptionEn: trimmed(5000),
    descriptionFr: optionalText(5000),
    categoryId: z.string().min(1).nullable(),
    batchId: z.string().min(1).nullable(),
    brand: optionalText(60),
    letterSizes: LetterSizesSchema,
    euSizes: EuSizesSchema,
    sizeNotes: optionalText(200),
    measurements: z.record(z.string(), z.number().positive().max(300)),
    condition: ConditionSchema.nullable(),
    price: z.number().int().min(0).max(MAX_PRICE),
    ...discountFields,
  })
  .partial()
  .openapi("ProductPatch");

export const ProductListQuery = z.object({
  status: ProductStatusSchema.optional(),
  categoryId: z.string().optional(),
  batchId: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

export const ImageOrderInput = z
  .object({ imageIds: z.array(z.string()).min(1).max(30) })
  .openapi("ImageOrderInput");

export const ProductActionInput = z
  .object({ action: z.enum(["publish", "hide", "unhide", "release"]) })
  .openapi("ProductActionInput");

/** Marking an item sold. For an available item (offline sale) the sale details are required. */
export const SellInput = z
  .object({
    customerName: trimmed(100).min(1, "Enter the customer's name").optional(),
    phone: optionalText(30),
    email: z.string().trim().email().max(254).nullish().or(z.literal("")).transform((v) => v || null),
    paymentMethod: z.enum(["CASH", "QR", "ON_DELIVERY", "OTHER"]).optional(),
    finalPrice: z.number().int().min(0).max(MAX_PRICE).optional(),
    deliveryFee: z.number().int().min(0).max(100_000).default(0),
    soldOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .openapi({ description: "Sale date (YYYY-MM-DD, Mauritius time). Defaults to today." }),
    notes: optionalText(1000),
  })
  .openapi("SellInput");

// ------------------------------------------------------------------ Batches

export const BatchInput = z
  .object({
    name: trimmed(80).min(1, "Enter a batch name"),
    notes: optionalText(1000),
    defaultCategoryId: z.string().min(1).nullable().default(null),
    defaultLetterSizes: LetterSizesSchema.default([]),
    defaultEuSizes: EuSizesSchema.default([]),
    defaultPrice: z.number().int().min(0).max(MAX_PRICE).nullable().default(null),
    defaultDiscountType: DiscountTypeSchema.nullable().default(null),
    defaultDiscountValue: z.number().int().min(1).max(MAX_PRICE).nullable().default(null),
    defaultDiscountStartsAt: isoDate.nullable().default(null),
    defaultDiscountEndsAt: isoDate.nullable().default(null),
  })
  .superRefine((b, ctx) => {
    if (b.defaultDiscountType === "PERCENT" && b.defaultDiscountValue && b.defaultDiscountValue > MAX_PERCENT) {
      ctx.addIssue({ code: "custom", path: ["defaultDiscountValue"], message: `Max ${MAX_PERCENT}%` });
    }
    if (
      b.defaultDiscountStartsAt &&
      b.defaultDiscountEndsAt &&
      b.defaultDiscountEndsAt <= b.defaultDiscountStartsAt
    ) {
      ctx.addIssue({ code: "custom", path: ["defaultDiscountEndsAt"], message: "End must be after start" });
    }
  })
  .openapi("BatchInput");

// ------------------------------------------------------------------ Settings

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const socialUrl = (hosts: string[]) =>
  z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .url()
      .max(200)
      .refine((u) => {
        try {
          const url = new URL(u);
          return url.protocol === "https:" && hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
        } catch {
          return false;
        }
      }, `Use a link starting with https:// on ${hosts[0]}`)
      .nullable(),
  );

export const SettingsPatch = z
  .object({
    deliveryFee: z.number().int().min(0).max(100_000),
    soldVisibleDays: z.number().int().min(0).max(365),
    newBadgeDays: z.number().int().min(0, "Enter 0 to 60 days").max(60, "Enter 0 to 60 days"),
    contactEmail: z.preprocess(emptyToNull, z.string().trim().email("Enter a valid email").max(254).nullable()),
    contactPhone: z.preprocess(
      emptyToNull,
      z
        .string()
        .trim()
        .max(30)
        .refine((v) => /^\+?[\d\s().-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, "")), "Enter a valid phone number")
        .nullable(),
    ),
    instagramUrl: socialUrl(["instagram.com"]),
    facebookUrl: socialUrl(["facebook.com", "fb.com"]),
  })
  .partial()
  .openapi("SettingsPatch");

// ---------------------------------------------------------------- Festive themes

const calendarDay = z.preprocess(
  emptyToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
    .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "Not a real date")
    .nullable(),
);

const bannerLink = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\/[^\s/]+\.[^\s]+$/.test(v),
      "Use a page on this site (starting with /) or a full https:// link",
    )
    .nullable(),
);

export const ThemeModeInput = z
  .object({ mode: z.enum(THEME_MODES).openapi({ description: "AUTO = by each theme's dates; OFF = no theme; or a theme key to show it now" }) })
  .openapi("ThemeModeInput");

export const ThemeInput = z
  .object({
    bannerEn: z.string().trim().max(140, "Keep the banner under 140 characters"),
    bannerFr: z.string().trim().max(140, "Keep the banner under 140 characters"),
    bannerUrl: bannerLink,
    startDay: calendarDay.openapi({ description: "First day (Mauritius), YYYY-MM-DD" }),
    endDay: calendarDay.openapi({ description: "Last day, included (Mauritius), YYYY-MM-DD" }),
  })
  .superRefine((v, ctx) => {
    if (!v.startDay !== !v.endDay) {
      ctx.addIssue({ code: "custom", path: [v.startDay ? "endDay" : "startDay"], message: "Set both the start and end dates, or neither" });
    } else if (v.startDay && v.endDay && v.endDay < v.startDay) {
      ctx.addIssue({ code: "custom", path: ["endDay"], message: "The end date must be on or after the start date" });
    }
  })
  .openapi("ThemeInput");
