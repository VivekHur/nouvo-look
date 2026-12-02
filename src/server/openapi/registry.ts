import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { THEME_KEYS, THEME_MODES } from "@/lib/themes";
import { z } from "@/server/http/zod";
import { AuthResponse, LoginBody, RefreshBody, UserSchema } from "@/server/auth/schemas";
import {
  BatchInput,
  CategoryInput,
  CategoryPatch,
  ImageOrderInput,
  ProductActionInput,
  ProductInput,
  ProductPatch,
  SellInput,
  SettingsPatch,
  ThemeInput,
  ThemeModeInput,
} from "@/server/schemas/admin";
import { CartItemInput, CheckoutInput, RegisterBody, WishlistItemInput } from "@/server/schemas/shop";
import { OrderNotesInput, OrderStatusInput } from "@/server/services/admin-orders";
import { MessageInput } from "@/server/services/chat";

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

  // ---------------------------------------------------------------- Public shop
  const localeQuery = z.object({
    locale: z.enum(["en", "fr"]).optional().openapi({ description: "Language of titles/descriptions (default: Accept-Language, else en). French falls back to English when empty." }),
  });
  const ShopPricing = z.object({ originalPrice: z.number(), finalPrice: z.number(), discountAmount: z.number(), onSale: z.boolean() });
  const ShopImg = z.object({ url: z.string(), thumbUrl: z.string(), width: z.number(), height: z.number() });
  const ShopCardSchema = registry.register(
    "ShopCard",
    z.object({
      id: z.string(),
      slug: z.string(),
      title: z.string(),
      brand: z.string().nullable(),
      category: z.object({ slug: z.string(), name: z.string() }).nullable(),
      letterSizes: z.array(z.string()),
      euSizes: z.array(z.number()),
      condition: z.string().nullable(),
      status: z.enum(["AVAILABLE", "RESERVED", "SOLD"]).openapi({ description: "RESERVED and SOLD items are shown with a badge and can't be ordered" }),
      pricing: ShopPricing,
      discountPercent: z.number(),
      isNew: z.boolean().openapi({ description: "Available and put on sale within the shop's \"New\" badge days" }),
      image: ShopImg.nullable(),
    }),
  );
  const ShopProductSchema = registry.register(
    "ShopProduct",
    ShopCardSchema.omit({ image: true }).extend({
      description: z.string(),
      sizeNotes: z.string().nullable(),
      measurements: z.array(z.object({ key: z.string(), cm: z.number() })),
      discountEndsAt: z.string().nullable(),
      images: z.array(ShopImg),
    }),
  );
  registry.registerPath({
    method: "get",
    path: "/api/v1/products",
    tags: ["Shop"],
    summary: "Browse the shop (on sale, reserved, and recently sold items)",
    request: {
      // Documentation of the query string (parsing is lenient: invalid values are ignored).
      query: localeQuery.extend({
        category: z.string().optional().openapi({ description: "Category slug" }),
        size: z.string().optional().openapi({ description: "Letter sizes, comma-separated, e.g. S,M" }),
        eu: z.string().optional().openapi({ description: "EU sizes, comma-separated, e.g. 36,38" }),
        min: z.number().int().optional().openapi({ description: "Minimum current price (Rs)" }),
        max: z.number().int().optional().openapi({ description: "Maximum current price (Rs)" }),
        condition: z.string().optional().openapi({ description: "Comma-separated: NEW_WITH_TAGS, LIKE_NEW, GOOD, FAIR" }),
        sale: z.enum(["1"]).optional().openapi({ description: "Only items with an active discount" }),
        sort: z.enum(["newest", "price_asc", "price_desc"]).optional(),
        q: z.string().optional().openapi({ description: "Search in titles, brand and category" }),
        page: z.number().int().optional().openapi({ description: "Page number (24 items per page)" }),
      }),
    },
    responses: {
      200: ok(z.object({ items: z.array(ShopCardSchema), total: z.number(), page: z.number(), pageSize: z.number(), hasMore: z.boolean() })),
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/v1/products/{slug}",
    tags: ["Shop"],
    summary: "Product details",
    request: { params: z.object({ slug: z.string() }), query: localeQuery },
    responses: { 200: ok(ShopProductSchema), 404: err("Not found or no longer visible") },
  });
  registry.registerPath({
    method: "get",
    path: "/api/v1/products/{slug}/similar",
    tags: ["Shop"],
    summary: "You may also like: up to 8 available pieces (same category and sizes first)",
    request: { params: z.object({ slug: z.string() }), query: localeQuery },
    responses: { 200: ok(z.object({ items: z.array(ShopCardSchema) })), 404: err("Not found or no longer visible") },
  });
  registry.registerPath({
    method: "get",
    path: "/api/v1/categories",
    tags: ["Shop"],
    summary: "Active categories with the number of visible items",
    request: { query: localeQuery },
    responses: { 200: ok(z.object({ items: z.array(z.object({ slug: z.string(), name: z.string(), count: z.number() })) })) },
  });

  // ---------------------------------------------------------------- Cart, checkout, customer accounts
  const cartHeaders = z.object({
    "x-cart-token": z.string().optional().openapi({ description: "Guest cart token (API clients). Websites use the nl_cart cookie. Logged-in customers use their account cart." }),
    "x-auth-mode": z.enum(["token"]).optional().openapi({ description: "Send `token` to receive a new guest cart's token as `cartToken` in the body" }),
  });
  const CartLine = z.object({
    productId: z.string(),
    slug: z.string(),
    title: z.string(),
    letterSizes: z.array(z.string()),
    euSizes: z.array(z.number()),
    imageUrl: z.string().nullable(),
    pricing: ShopPricing,
    available: z.boolean(),
    reason: z.enum(["RESERVED", "SOLD", "UNAVAILABLE"]).nullable().openapi({ description: "Why the item can't be ordered (it stays in the cart, excluded from totals)" }),
  });
  const Cart = registry.register(
    "Cart",
    z.object({
      items: z.array(CartLine),
      availableCount: z.number(),
      subtotal: z.number(),
      discountTotal: z.number(),
      deliveryFee: z.number(),
      total: z.number(),
      canCheckout: z.boolean(),
      paymentQrAvailable: z.boolean(),
      cartToken: z.string().optional().openapi({ description: "Only when a guest cart was just created in token mode" }),
    }),
  );
  registry.registerPath({ method: "get", path: "/api/v1/cart", tags: ["Cart"], summary: "Current cart", request: { headers: cartHeaders }, responses: { 200: ok(Cart) } });
  registry.registerPath({
    method: "post",
    path: "/api/v1/cart/items",
    tags: ["Cart"],
    summary: "Add an item (creates a guest cart if needed)",
    request: { headers: cartHeaders, body: { content: { "application/json": { schema: CartItemInput } } } },
    responses: { 200: ok(Cart), 404: err("Not available"), 409: err("Reserved or sold (ITEMS_UNAVAILABLE)") },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/v1/cart/items/{productId}",
    tags: ["Cart"],
    summary: "Remove an item",
    request: { headers: cartHeaders, params: z.object({ productId: z.string() }) },
    responses: { 200: ok(Cart) },
  });

  // ---------------------------------------------------------------- Wishlist
  const wishlistHeaders = z.object({
    "x-wishlist-token": z.string().optional().openapi({ description: "Guest wishlist token (API clients). Websites use the nl_wish cookie. Logged-in customers use their account list." }),
    "x-auth-mode": z.enum(["token"]).optional().openapi({ description: "Send `token` to receive a new guest list's token as `wishlistToken` in the body" }),
  });
  const Wishlist = registry.register(
    "Wishlist",
    z.object({
      items: z.array(ShopCardSchema).openapi({ description: "Saved pieces the shop still shows, most recently saved first" }),
      count: z.number(),
      wishlistToken: z.string().optional().openapi({ description: "Only when a guest list was just created in token mode" }),
    }),
  );
  registry.registerPath({ method: "get", path: "/api/v1/wishlist", tags: ["Wishlist"], summary: "Saved pieces", request: { headers: wishlistHeaders }, responses: { 200: ok(Wishlist) } });
  registry.registerPath({
    method: "post",
    path: "/api/v1/wishlist/items",
    tags: ["Wishlist"],
    summary: "Save a piece (creates a guest list if needed; max 100)",
    request: { headers: wishlistHeaders, body: { content: { "application/json": { schema: WishlistItemInput } } } },
    responses: { 200: ok(Wishlist), 404: err("Not shown in the shop"), 422: err("List full") },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/v1/wishlist/items/{productId}",
    tags: ["Wishlist"],
    summary: "Remove a saved piece",
    request: { headers: wishlistHeaders, params: z.object({ productId: z.string() }) },
    responses: { 200: ok(Wishlist) },
  });

  const CustomerOrder = registry.register("CustomerOrder", z.object({ number: z.number(), displayNumber: z.string(), status: z.string(), total: z.number() }).passthrough());
  registry.registerPath({
    method: "post",
    path: "/api/v1/orders",
    tags: ["Orders"],
    summary: "Place an order from the cart (items are reserved immediately; all prices computed on the server)",
    request: { headers: cartHeaders.pick({ "x-cart-token": true }), body: { content: { "application/json": { schema: CheckoutInput } } } },
    responses: {
      201: ok(
        z.object({ number: z.number(), displayNumber: z.string(), status: z.string(), total: z.number(), accessToken: z.string().openapi({ description: "Private token for the order page (X-Order-Token)" }), orderUrl: z.string() }),
        "Order placed",
      ),
      409: err("ITEMS_UNAVAILABLE (details.productIds) or PRICE_CHANGED (details.total)"),
      422: err("Validation error, or the cart changed"),
      429: err("Too many orders"),
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/v1/orders",
    tags: ["Orders"],
    summary: "The logged-in customer's orders",
    security: [{ bearerAuth: [] }, { cookieAuth: [] }],
    responses: { 200: ok(z.object({ items: z.array(z.object({ number: z.number(), displayNumber: z.string(), status: z.string(), total: z.number(), itemCount: z.number(), placedAt: z.string() })) })), 401: err("Not logged in") },
  });
  registry.registerPath({
    method: "get",
    path: "/api/v1/orders/{number}",
    tags: ["Orders"],
    summary: "One order (logged-in owner, or the private token)",
    request: {
      params: z.object({ number: z.number() }),
      headers: z.object({ "x-order-token": z.string().optional() }),
      query: z.object({ locale: z.enum(["en", "fr"]).optional() }),
    },
    responses: { 200: ok(CustomerOrder), 404: err("Not found (or no access)") },
  });
  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/register",
    tags: ["Auth"],
    summary: "Create a customer account (and log in; merges the guest cart)",
    request: { headers: tokenModeHeader, body: { content: { "application/json": { schema: RegisterBody } } } },
    responses: { 200: ok(AuthResponse), 409: err("Email already registered"), 422: err("Validation error"), 429: err("Too many attempts") },
  });
  registry.registerPath({
    method: "get",
    path: "/api/v1/settings/public",
    tags: ["Shop"],
    summary: "Delivery fee and payment QR code",
    responses: { 200: ok(z.object({ deliveryFee: z.number(), paymentQrAvailable: z.boolean(), paymentQrUrl: z.string().nullable() })) },
  });

  const ActiveThemeSchema = z
    .object({
      key: z.enum(THEME_KEYS),
      slug: z.string(),
      banner: z.object({ text: z.string(), url: z.string().nullable() }).nullable(),
    })
    .nullable()
    .openapi("ActiveTheme");
  registry.registerPath({
    method: "get",
    path: "/api/v1/theme",
    tags: ["Shop"],
    summary: "Festive theme showing now (null when none), banner in the language from ?locale= or Accept-Language",
    responses: { 200: ok(z.object({ theme: ActiveThemeSchema })) },
  });

  // ---------------------------------------------------------------- Admin catalogue
  const adminSec: Record<string, string[]>[] = [{ bearerAuth: [] }, { cookieAuth: [] }];
  const adminErr = { 401: err("Not logged in"), 403: err("Not an admin") };
  const jsonBody = (schema: z.ZodType) => ({ body: { content: { "application/json": { schema } } } });
  const fileBody = {
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({ file: z.string().openapi({ format: "binary", description: "JPEG, PNG or WebP, max 15 MB" }) }),
        },
      },
    },
  };
  const idParam = z.object({ id: z.string() });
  const anyJson = (d = "OK") => ({ description: d, content: { "application/json": { schema: z.object({}).passthrough() } } });

  const Pricing = registry.register(
    "Pricing",
    z.object({ originalPrice: z.number(), finalPrice: z.number(), discountAmount: z.number(), onSale: z.boolean() }),
  );
  const Image = registry.register(
    "ProductImage",
    z.object({ id: z.string(), url: z.string(), thumbUrl: z.string(), width: z.number(), height: z.number() }),
  );
  const AdminProduct = registry.register(
    "AdminProduct",
    z
      .object({
        id: z.string(),
        slug: z.string(),
        status: z.enum(["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "HIDDEN"]),
        titleEn: z.string(),
        price: z.number(),
        images: z.array(Image),
        pricing: Pricing,
        publishProblems: z.array(z.string()).openapi({ description: "What's missing before it can go on sale" }),
      })
      .passthrough(),
  );
  const Settings = registry.register(
    "AdminSettings",
    z.object({ deliveryFee: z.number(), soldVisibleDays: z.number(), newBadgeDays: z.number(), paymentQrUrl: z.string().nullable() }),
  );

  const path = (method: "get" | "post" | "put" | "patch" | "delete", p: string, summary: string, extra: object = {}) =>
    registry.registerPath({ method, path: p, tags: ["Admin"], summary, security: adminSec, responses: { 200: anyJson(), ...adminErr }, ...extra });

  path("get", "/api/v1/admin/categories", "List categories (with product counts)");
  path("post", "/api/v1/admin/categories", "Create a category", { request: jsonBody(CategoryInput), responses: { 201: anyJson("Created"), 422: err("Validation error"), ...adminErr } });
  path("patch", "/api/v1/admin/categories/{id}", "Update a category", { request: { params: idParam, ...jsonBody(CategoryPatch) } });
  path("delete", "/api/v1/admin/categories/{id}", "Delete a category (only if it has no products)", {
    request: { params: idParam },
    responses: { 204: { description: "Deleted" }, 409: err("Category still has products"), ...adminErr },
  });

  path("get", "/api/v1/admin/products", "List products", {
    request: {
      query: z.object({
        status: z.enum(["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "HIDDEN"]).optional(),
        categoryId: z.string().optional(),
        batchId: z.string().optional(),
        q: z.string().optional(),
        page: z.number().optional(),
        pageSize: z.number().optional(),
      }),
    },
    responses: { 200: ok(z.object({ items: z.array(AdminProduct), total: z.number(), page: z.number(), pageSize: z.number() })), ...adminErr },
  });
  path("post", "/api/v1/admin/products", "Create a product (as a draft)", {
    request: jsonBody(ProductInput),
    responses: { 201: ok(AdminProduct, "Created"), 422: err("Validation error"), ...adminErr },
  });
  path("get", "/api/v1/admin/products/{id}", "Get a product", { request: { params: idParam }, responses: { 200: ok(AdminProduct), 404: err("Not found"), ...adminErr } });
  path("patch", "/api/v1/admin/products/{id}", "Edit a product (any field, including price)", {
    request: { params: idParam, ...jsonBody(ProductPatch) },
    responses: { 200: ok(AdminProduct), 422: err("Validation error"), ...adminErr },
  });
  path("delete", "/api/v1/admin/products/{id}", "Delete a product (soft delete; not while reserved)", {
    request: { params: idParam },
    responses: { 204: { description: "Deleted" }, 409: err("Reserved"), ...adminErr },
  });
  path("post", "/api/v1/admin/products/{id}/images", "Upload one photo (converted to WebP, resized, metadata stripped)", {
    request: { params: idParam, ...fileBody },
    responses: { 201: ok(Image, "Uploaded"), 422: err("Not a supported image"), ...adminErr },
  });
  path("put", "/api/v1/admin/products/{id}/images", "Reorder photos (first = main photo)", {
    request: { params: idParam, ...jsonBody(ImageOrderInput) },
    responses: { 200: ok(z.object({ images: z.array(Image) })), ...adminErr },
  });
  path("delete", "/api/v1/admin/products/{id}/images/{imageId}", "Delete a photo", {
    request: { params: z.object({ id: z.string(), imageId: z.string() }) },
    responses: { 204: { description: "Deleted" }, ...adminErr },
  });
  path("post", "/api/v1/admin/products/{id}/actions", "Change status: publish / unhide (→ on sale), hide, release (reserved → on sale)", {
    request: { params: idParam, ...jsonBody(ProductActionInput) },
    responses: { 200: ok(AdminProduct), 409: err("Not allowed from the current status"), 422: err("Not ready to go on sale"), ...adminErr },
  });
  path("post", "/api/v1/admin/products/{id}/sell", "Mark as sold. Reserved item: sold in its order. Item on sale: offline sale (customerName and paymentMethod required), recorded in sales history.", {
    request: { params: idParam, ...jsonBody(SellInput) },
    responses: { 200: ok(AdminProduct), 409: err("Not allowed from the current status"), 422: err("Validation error"), ...adminErr },
  });

  path("get", "/api/v1/admin/batches", "List batches");
  path("post", "/api/v1/admin/batches", "Create a batch with default values", { request: jsonBody(BatchInput), responses: { 201: anyJson("Created"), 422: err("Validation error"), ...adminErr } });
  path("get", "/api/v1/admin/batches/{id}", "Get a batch", { request: { params: idParam } });
  path("put", "/api/v1/admin/batches/{id}", "Update a batch (defaults only affect items created afterwards)", { request: { params: idParam, ...jsonBody(BatchInput) } });
  path("delete", "/api/v1/admin/batches/{id}", "Delete a batch (its products are kept)", { request: { params: idParam }, responses: { 204: { description: "Deleted" }, ...adminErr } });
  path("post", "/api/v1/admin/batches/{id}/photos", "Bulk upload: one photo → one draft product with the batch defaults", {
    request: { params: idParam, ...fileBody },
    responses: { 201: ok(AdminProduct, "Draft created"), 422: err("Not a supported image"), ...adminErr },
  });

  const ThemeRow = z.object({
    key: z.enum(THEME_KEYS),
    name: z.string(),
    bannerEn: z.string(),
    bannerFr: z.string(),
    bannerUrl: z.string().nullable(),
    startDay: z.string().nullable(),
    endDay: z.string().nullable(),
    inDates: z.boolean(),
  });
  const ThemesOverview = registry.register(
    "AdminThemes",
    z.object({ mode: z.enum(THEME_MODES), showingNow: z.enum(THEME_KEYS).nullable(), themes: z.array(ThemeRow) }),
  );
  path("get", "/api/v1/admin/themes", "Festive themes: mode, theme showing now, each theme's banner and dates", { responses: { 200: ok(ThemesOverview), ...adminErr } });
  path("patch", "/api/v1/admin/themes", "Set the theme mode (AUTO by dates, OFF, or force a theme)", { request: jsonBody(ThemeModeInput), responses: { 200: ok(ThemesOverview), 422: err("Validation error"), ...adminErr } });
  path("put", "/api/v1/admin/themes/{key}", "Update a theme's banner (EN/FR, link) and dates (Mauritius days, end included)", {
    request: { params: z.object({ key: z.enum(THEME_KEYS) }), ...jsonBody(ThemeInput) },
    responses: { 200: ok(ThemeRow), 404: err("Unknown theme"), 422: err("Validation error"), ...adminErr },
  });

  path("get", "/api/v1/admin/settings", "Get settings", { responses: { 200: ok(Settings), ...adminErr } });
  path("patch", "/api/v1/admin/settings", "Update delivery fee / days sold items stay visible", { request: jsonBody(SettingsPatch), responses: { 200: ok(Settings), ...adminErr } });
  path("post", "/api/v1/admin/settings/payment-qr", "Upload or replace the payment QR code", { request: fileBody, responses: { 200: ok(Settings), ...adminErr } });
  path("delete", "/api/v1/admin/settings/payment-qr", "Remove the payment QR code", { responses: { 200: ok(Settings), ...adminErr } });

  // ---------------------------------------------------------------- Admin orders & sales
  path("get", "/api/v1/admin/orders", "Website orders (unopened first)", {
    request: {
      query: z.object({
        status: z.enum(["PLACED", "PAID", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED", "OPEN", "NEW"]).optional().openapi({ description: "OPEN = placed, paid or out for delivery; NEW = not opened yet" }),
        q: z.string().optional().openapi({ description: "Order number (e.g. NL-000123), name, phone or email" }),
        page: z.number().optional(),
      }),
    },
  });
  path("get", "/api/v1/admin/orders/{id}", "Order details (marks it as seen)", { request: { params: idParam }, responses: { 200: anyJson(), 404: err("Not found"), ...adminErr } });
  path("patch", "/api/v1/admin/orders/{id}", "Save private notes", { request: { params: idParam, ...jsonBody(OrderNotesInput) } });
  path("post", "/api/v1/admin/orders/{id}/status", "Change status. COMPLETED sells all reserved items; CANCELLED puts them back on sale. Completed and cancelled orders are final.", {
    request: { params: idParam, ...jsonBody(OrderStatusInput) },
    responses: { 200: anyJson(), 409: err("Not allowed from the current status"), ...adminErr },
  });
  const salesQuery = z.object({
    from: z.string().optional().openapi({ description: "YYYY-MM-DD (Mauritius time). Default: first day of this month" }),
    to: z.string().optional().openapi({ description: "YYYY-MM-DD, inclusive. Default: today" }),
    categoryId: z.string().optional(),
    batchId: z.string().optional(),
    paymentMethod: z.enum(["QR", "ON_DELIVERY", "CASH", "OTHER"]).optional(),
  });
  path("get", "/api/v1/admin/sales", "Sales history with totals (items sold, revenue, discounts, delivery fees)", { request: { query: salesQuery } });
  path("get", "/api/v1/admin/sales/export", "CSV export (one row per item sold, full snapshot details)", {
    request: { query: salesQuery },
    responses: { 200: { description: "CSV file (UTF-8 with BOM)", content: { "text/csv": { schema: z.string() } } }, ...adminErr },
  });

  // ---------------------------------------------------------------- Order chat
  const ChatMessageSchema = registry.register(
    "ChatMessage",
    z.object({ id: z.string(), sender: z.enum(["ADMIN", "CUSTOMER"]), body: z.string(), createdAt: z.string() }),
  );
  const sinceQuery = z.object({ since: z.string().optional().openapi({ description: "ISO date: only messages after it (for polling every few seconds)" }) });
  registry.registerPath({
    method: "get",
    path: "/api/v1/orders/{number}/messages",
    tags: ["Chat"],
    summary: "Chat messages for an order (oldest first). Marks them read for the customer.",
    request: { params: z.object({ number: z.number() }), headers: z.object({ "x-order-token": z.string().optional() }), query: sinceQuery },
    responses: { 200: ok(z.object({ messages: z.array(ChatMessageSchema) })), 404: err("Not found (or no access)") },
  });
  registry.registerPath({
    method: "post",
    path: "/api/v1/orders/{number}/messages",
    tags: ["Chat"],
    summary: "Send a message to the shop (the shop is emailed, at most every 15 minutes)",
    request: { params: z.object({ number: z.number() }), headers: z.object({ "x-order-token": z.string().optional() }), body: { content: { "application/json": { schema: MessageInput } } } },
    responses: { 201: ok(ChatMessageSchema, "Sent"), 404: err("Not found (or no access)"), 422: err("Empty or too long (max 2000)"), 429: err("Too many messages") },
  });
  path("get", "/api/v1/admin/orders/{id}/messages", "Chat messages for an order (marks them read for the admin)", {
    request: { params: idParam, query: sinceQuery },
    responses: { 200: ok(z.object({ messages: z.array(ChatMessageSchema) })), ...adminErr },
  });
  path("post", "/api/v1/admin/orders/{id}/messages", "Reply to the customer (they are emailed, at most every 15 minutes)", {
    request: { params: idParam, ...jsonBody(MessageInput) },
    responses: { 201: ok(ChatMessageSchema, "Sent"), ...adminErr },
  });
  path("get", "/api/v1/admin/notifications", "Counts for the admin badge: new orders and orders with unread messages", {
    responses: { 200: ok(z.object({ newOrders: z.number(), unreadChats: z.number() })), ...adminErr },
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
