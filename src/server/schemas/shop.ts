import { z } from "@/server/http/zod";

// Mauritius spans roughly: Mauritius island, Rodrigues (63.4°E), Agaléga (10.4°S).
export const MU_BOUNDS = { minLat: -21, maxLat: -10, minLng: 56, maxLng: 64 };

/** Phone: digits, spaces, dashes, dots, brackets and a leading +; 7 to 15 digits. */
export const PhoneSchema = z
  .string()
  .trim()
  .max(30)
  .refine((v) => /^\+?[\d\s().-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, "")), {
    message: "Enter a valid phone number",
  })
  .openapi({ example: "+230 5712 3456" });

export const CheckoutInput = z
  .object({
    customerName: z.string().trim().min(2, "Enter your name").max(100),
    phone: PhoneSchema,
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
    addressText: z.string().trim().min(5, "Enter your delivery address").max(500),
    lat: z.number().min(MU_BOUNDS.minLat).max(MU_BOUNDS.maxLat).nullable().default(null),
    lng: z.number().min(MU_BOUNDS.minLng).max(MU_BOUNDS.maxLng).nullable().default(null),
    paymentMethod: z.enum(["QR", "ON_DELIVERY"]),
    productIds: z
      .array(z.string().min(1))
      .min(1)
      .max(30)
      .refine((ids) => new Set(ids).size === ids.length, "Duplicate items"),
    expectedTotal: z.number().int().min(0).openapi({ description: "The total the customer saw. If prices changed, the order is refused with PRICE_CHANGED." }),
    locale: z.enum(["en", "fr"]).default("en"),
  })
  .refine((v) => (v.lat === null) === (v.lng === null), { message: "The map pin must be in Mauritius", path: ["lat"] })
  .openapi("CheckoutInput");

export const CartItemInput = z.object({ productId: z.string().min(1) }).openapi("CartItemInput");
export const WishlistItemInput = z.object({ productId: z.string().min(1) }).openapi("WishlistItemInput");

export const RegisterBody = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(100),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
    password: z.string().min(8, "Use at least 8 characters").max(200),
    phone: PhoneSchema.optional().or(z.literal("").transform(() => undefined)),
    cartToken: z.string().max(100).optional(),
    wishlistToken: z.string().max(100).optional(),
  })
  .openapi("RegisterBody");
