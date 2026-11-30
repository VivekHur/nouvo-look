import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { z } from "@/server/http/zod";
import { AuthResponse, LoginBody, RefreshBody, UserSchema } from "@/server/auth/schemas";

/**
 * OpenAPI document for /api/v1, generated from the same Zod schemas
 * the route handlers use for validation. Add each new endpoint here.
 */
export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent("securitySchemes", "bearerAuth", {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
    description: "Access token from login/refresh in token mode (header `X-Auth-Mode: token`).",
  });
  registry.registerComponent("securitySchemes", "cookieAuth", {
    type: "apiKey",
    in: "cookie",
    name: "nl_access",
    description: "Set automatically for website clients.",
  });

  const ErrorSchema = registry.register(
    "Error",
    z.object({
      error: z.object({
        code: z.string().openapi({ example: "VALIDATION_ERROR" }),
        message: z.string(),
        details: z.unknown().optional(),
      }),
    }),
  );
  const err = (description: string) => ({ description, content: { "application/json": { schema: ErrorSchema } } });
  const ok = (schema: z.ZodType, description = "OK") => ({
    description,
    content: { "application/json": { schema } },
  });
  const tokenModeHeader = z.object({
    "x-auth-mode": z
      .enum(["token"])
      .optional()
      .openapi({ description: "Send `token` to receive tokens in the body (mobile apps) instead of cookies." }),
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/health",
    tags: ["System"],
    summary: "Health check",
    responses: { 200: ok(z.object({ status: z.literal("ok"), db: z.literal("ok") })) },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/login",
    tags: ["Auth"],
    summary: "Log in with email and password",
    request: { headers: tokenModeHeader, body: { content: { "application/json": { schema: LoginBody } } } },
    responses: {
      200: ok(AuthResponse),
      401: err("Incorrect email or password"),
      422: err("Validation error"),
      429: err("Too many attempts"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/refresh",
    tags: ["Auth"],
    summary: "Exchange a refresh token for a new token pair (rotation)",
    description: "Token-mode clients send `refreshToken` in the body. Websites rely on the refresh cookie.",
    request: { body: { content: { "application/json": { schema: RefreshBody } } } },
    responses: { 200: ok(AuthResponse), 401: err("Refresh token invalid or expired") },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/logout",
    tags: ["Auth"],
    summary: "Log out (revokes the refresh token, clears cookies)",
    request: { body: { content: { "application/json": { schema: RefreshBody } } } },
    responses: { 204: { description: "Logged out" } },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/auth/me",
    tags: ["Auth"],
    summary: "Current user",
    security: [{ bearerAuth: [] }, { cookieAuth: [] }],
    responses: { 200: ok(z.object({ user: UserSchema })), 401: err("Not logged in") },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/summary",
    tags: ["Admin"],
    summary: "Dashboard counts (admin only)",
    security: [{ bearerAuth: [] }, { cookieAuth: [] }],
    responses: {
      200: ok(z.object({ products: z.number(), openOrders: z.number() })),
      401: err("Not logged in"),
      403: err("Not an admin"),
    },
  });

  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Nouvo Look API",
      version: "1.0.0",
      description:
        "REST API used by the Nouvo Look website and future mobile app. Money values are whole Mauritian rupees (Rs).",
    },
    servers: [{ url: "/" }],
  });
}
