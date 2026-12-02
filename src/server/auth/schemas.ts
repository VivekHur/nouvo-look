import { z } from "@/server/http/zod";

export const LoginBody = z
  .object({
    email: z.string().trim().email().max(254).openapi({ example: "admin@example.com" }),
    password: z.string().min(1).max(200),
    cartToken: z.string().max(100).optional().openapi({ description: "Guest cart to merge into the account (API clients)" }),
    wishlistToken: z.string().max(100).optional().openapi({ description: "Guest wishlist to merge into a customer account (API clients)" }),
  })
  .openapi("LoginBody");

export const RefreshBody = z
  .object({
    refreshToken: z
      .string()
      .min(10)
      .max(200)
      .optional()
      .openapi({ description: "Required for token-mode (mobile) clients. Websites use the refresh cookie instead." }),
  })
  .openapi("RefreshBody");

export const UserSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    phone: z.string().nullable(),
    role: z.enum(["ADMIN", "CUSTOMER"]),
  })
  .openapi("User");

export const AuthResponse = z
  .object({
    user: UserSchema,
    accessToken: z.string().optional().openapi({ description: "Token mode only" }),
    refreshToken: z.string().optional().openapi({ description: "Token mode only" }),
    accessTokenExpiresIn: z.number().optional().openapi({ description: "Seconds. Token mode only" }),
  })
  .openapi("AuthResponse");
