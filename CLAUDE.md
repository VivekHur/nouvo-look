# CLAUDE.md: Nouvo Look

A bilingual (EN/FR), mobile-first shop for second-hand women's clothing in Mauritius. A single owner/admin sells her own stock; every item is one-of-a-kind (quantity 1). Currency: Mauritian Rupee (Rs).

## Working rules (from the owner)
- Only build what is specified. If something is unclear or missing, **ask** instead of guessing.
- **Ask before adding any new library or service.**
- Build one phase at a time. **Don't start the next phase until the owner confirms the current one works.**
- End of each phase: `docker compose up` works from a clean start, tests pass, give a short manual test checklist, update this file + README, commit, and push to GitHub (`VivekHur/nouvo-look`, public).
- Secrets go only in `.env` (git-ignored). Keep `.env.example` in sync.
- **Never add Claude as co-author**: no `Co-Authored-By` trailers or "Generated with Claude" lines in commits, PRs or files.
- At the end of each phase, also update `docs/Nouvo-Look-Progress-and-Testing.docx` (what was built, tests, brief check).

## Current status
- [x] Phase 1: project setup, database (full schema), admin login, API docs skeleton, tests
- [x] Phase 2: products, photos, categories, batches, discounts, settings (admin), sample data
- [x] Phase 3: customer browsing, filters, product page, language switcher, public shop API
- [x] Phase 4: cart, checkout (QR / pay on delivery, map pin), reservation, confirmation email, customer accounts
- [x] Phase 5: admin orders dashboard, sales history (filters, totals, CSV)
- [x] Phase 6: order chat (polling), unread indicators, chat emails
- [x] Phase 7: policy and contact pages, status / new-order / password-reset emails, production setup, performance and accessibility
- [x] Shopper extras: auto-load on scroll, wishlist (hearts), "You may also like", "New" badge, share button, richer admin dashboard
- [x] Festive themes: admin Themes page (Christmas, Valentine's, Diwali, Chinese New Year), banner, colours, decorations, Mimi costumes
- [x] Polish round: filters kept on "Back to shop", cart drawer, quick add on cards, real sample photos, mascot (backup of the previous state: branch `backup/pre-flair`)

## Stack
- **Next.js 16** (App Router, Turbopack) + **TypeScript** + **Tailwind CSS v4**. A single app serves both the web UI and the REST API.
- **PostgreSQL 16** + **Prisma 7** (`prisma-client` generator → `src/generated/prisma`, git-ignored; uses the `@prisma/adapter-pg` driver adapter; DB URL configured in `prisma.config.ts`).
- **Zod 4** for validation, plus **@asteasolutions/zod-to-openapi** for docs. The Scalar UI is loaded from the jsdelivr CDN at `/api/docs`.
- **jose** (JWT) + **argon2** (password hashing).
- **Vitest** for tests.
- Docker Compose project `thrift-site`: `web` (host port 3001), `db` (5434; 5433 was taken on the dev machine), `mailpit` (UI 8026, SMTP 1026). Ports are configurable in `.env`.
- **sharp** for image processing.
- **next-intl** (EN/FR routing + messages) and **yet-another-react-lightbox** (photo zoom; loaded only when a photo is tapped).
- **nodemailer** (SMTP; Mailpit in dev) and **leaflet + react-leaflet** (OpenStreetMap tiles, no API key; map code loads only when a map is shown).
- **three** (three.js, for the 3D corner Mimi only; loaded after page load, on computers only).

## Running
```bash
cp .env.example .env   # fill in CHANGEME values
docker compose up      # http://localhost:3001, admin at /admin
docker compose exec web npm test
docker compose exec web npm run typecheck
docker compose exec web npx prisma migrate dev --name <change>   # after schema edits
```
The entrypoint (`docker/entrypoint.sh`) runs `npm ci` when the lockfile changes (node_modules is a Docker volume), then `prisma generate`, `migrate deploy` and the idempotent seed.

## Architecture
- `src/app/api/v1/**`: REST route handlers. Keep them thin: validate with Zod (`parseJson`), call services, return JSON. Wrap each in `handler()` from `src/server/http/handler.ts` for consistent errors `{ error: { code, message, details? } }`.
- `src/server/**`: business logic. Web pages (server components) may call services directly, but **all prices, discounts, fees and totals are computed server-side**.
- `src/server/openapi/registry.ts`: **register every new endpoint here** (reusing its Zod schemas).
- `src/server/services/*`: categories, products (CRUD + photos + `publishProblems`), inventory (status changes: publish/hide/release/sell, offline sales), batches (defaults + bulk photo → draft), settings, snapshot (order-item snapshot + photo copy).
- `src/server/schemas/admin.ts`: Zod input schemas for the admin API.
- `src/lib/*`: pure rules shared by server and UI: `pricing.ts` (discounts, totals), `sizes.ts`, `measurements.ts`, `dates.ts` (Mauritius UTC+4 day handling), `money.ts`. The UI uses them only for previews.
- `src/server/storage/*`: the `StorageDriver` interface plus `LocalDiskStorage` (Docker volume at `UPLOADS_DIR`). Files are served by `src/app/media/[...key]/route.ts` with immutable caching (keys contain random ids).
- `src/server/images.ts`: upload pipeline. JPEG/PNG/WebP(/AVIF) only, detected from content, max 15 MB. Auto-rotates, strips all metadata, and saves WebP large (1600px) + thumb (600px). The QR code is stored as lossless PNG (max 1000px).
- **Customer site** (`src/app/[locale]/...`): its own root layout with `<html lang>`. The admin has a separate root layout (`src/app/admin/layout.tsx`), and there is no `src/app/layout.tsx`.
  - i18n: `src/i18n/{routing,request,navigation}.ts`, texts in `messages/en.json` + `messages/fr.json` (a test checks that both have the same keys). **Every customer-facing string goes in both files.** Use `Link`/`useRouter` from `@/i18n/navigation` on customer pages.
  - `src/proxy.ts` runs next-intl's middleware for customer paths ("/" → visitor's language via cookie/Accept-Language; paths without a language get /en) and the admin guard for /admin and /api/v1/admin.
  - `src/server/services/shop.ts`: visibility rule, filters, search, sorting, localized cards and product details. Used by both the pages and the public API (`/api/v1/products`, `/api/v1/products/{slug}`, `/api/v1/categories`, language from `?locale=` or Accept-Language).
  - Filters live in the URL (`?category=&size=S,M&eu=38&min=&max=&condition=&sale=1&sort=&q=&page=`, built with `src/lib/shop-url.ts`). Invalid values are ignored rather than failing.
  - Shop "Show more" renders pages 1..N (no client-side state). The API returns one page at a time (24 per page). `AutoLoadMore` also loads the next page by itself when the button scrolls near the screen (IntersectionObserver → `router.replace`, so Back doesn't step through pages); without JS it's a plain link.
- **Cart** (`src/server/services/cart.ts`): a logged-in customer's cart belongs to the account. A guest cart is identified by a random token: the `nl_cart` httpOnly cookie (website), or the `X-Cart-Token` header (API; send `X-Auth-Mode: token` on the first add to get `cartToken` back). Only the token hash is stored. Login and register merge the guest cart into the account cart and clear the cookie. Max 30 items.
  - Carts don't hold items. Availability is checked on every view: unavailable items (reserved, sold, hidden, deleted) stay listed with a `reason`, are excluded from totals, and checkout proceeds with the available ones only. With nothing orderable, the fee and total are 0.
- **Checkout** (`placeOrder` in `src/server/services/orders.ts`): one transaction does all of this:
  - reserve with `updateMany where status=AVAILABLE`; if the count is short, roll back with 409 `ITEMS_UNAVAILABLE` and `details.productIds`
  - price everything on the server
  - compare against the client's `expectedTotal`; a mismatch rolls back with 409 `PRICE_CHANGED` and `details.total`
  - lock the current delivery fee onto the order
  - snapshot the items and copy their photos
  - create the order (PLACED) with a random access token (only its hash is stored)
  - remove the ordered items from the buyer's cart only.

  The client never sends prices. Pay by QR is refused if no QR code is set up.
- **Order page** `/[locale]/orders/[number]?t=TOKEN` (API: `GET /api/v1/orders/{number}` with `X-Order-Token`). Access is for the logged-in owner, or anyone with the token; everything else gets 404. It shows the QR code and exact amount while a QR order is PLACED.
- **Emails** (`src/server/email/*`): order confirmation in the order's language. Texts are in the `email` namespace of the messages files (via next-intl's `createTranslator`). The QR code is embedded inline (cid); product photos are linked via `APP_URL`, which must be the public URL in production. Sending failures are logged and don't fail the order.
- **Customer accounts**: `POST /api/v1/auth/register` (CUSTOMER role) plus the same login, refresh and logout as the admin. Pages: `/[locale]/account` (order history), `/account/login`, `/account/register` (`?next=/checkout`). Guest orders aren't attached to an account created later.
- **Session refresh** is shared: `src/app/session/refresh/route.ts`. The proxy sends browsers there when the access token expired but a refresh cookie exists, for admin pages and localized customer pages. A failed refresh sends admins to the login page; customers just continue as guests.
- Phone validation: 7–15 digits, with spaces, dashes and a leading + allowed. The map pin must be inside Mauritius (lat −21…−10, lng 56…64, which covers Rodrigues and Agaléga); lat and lng are both given or both null.
- Rate limits (in-memory, per IP): login 10 per 15 min per IP+email, register 10/h, orders 20/h.
- **Admin orders** (`src/server/services/admin-orders.ts`, pages `/admin/orders`, `/admin/orders/[id]`):
  - Website orders only; offline sales live in sales history.
  - Unopened orders come first. `Order.adminViewedAt` is set when the admin opens an order (page or API GET); the nav badge counts unopened, non-cancelled orders.
  - Status rules:
    - PLACED, PAID and OUT_FOR_DELIVERY are "open", and the admin can move freely between them. Each move records its date the first time.
    - COMPLETED: ACTIVE items become SOLD and products become SOLD with `soldAt` now. `paidAt` is filled in if missing (pay on delivery).
    - CANCELLED: ACTIVE items become RELEASED and products go back to AVAILABLE. This is refused once any item is SOLD.
    - COMPLETED and CANCELLED are final.
    - Changes are conditional on the current status, so concurrent changes can't both apply.
  - Item actions on the order page reuse the product endpoints: sell (reserved → sold) and release.
  - Contact links: tel, WhatsApp (`wa.me/230…` for 7–8 digit local numbers), Google Maps and OSM links from the pin. These are plain links, not integrations.
- **Sales history** (`src/server/services/sales.ts`, `/admin/sales`, CSV at `/api/v1/admin/sales/export`):
  - Rows are OrderItems with state SOLD (website and offline), read from the snapshot.
  - Filters: Mauritius-day range on `soldAt` (defaults to the current month), category/batch (snapshot ids, including deleted ones) and payment method.
  - Totals: items, orders, original value, discounts, item revenue, delivery fees and total. An order's fee counts once, and only when all its sold items match the filter.
  - The page lists the latest 300 sales; totals and the CSV cover all of them.
  - CSV: UTF-8 with BOM, CRLF, one row per item with the order fields repeated. Formula-like cells (`=`, `@`, or `+`/`-` followed by non-numbers) get a leading `'` to prevent CSV injection.
- After a schema change in development, run `npx prisma generate` and restart `web`; the running dev server keeps the old Prisma client in memory.
- **Order chat** (`src/server/services/chat.ts`, `src/components/ChatBox.tsx`):
  - One conversation per WEBSITE order (offline sales have none), messages up to 2000 chars.
  - Customer API: `/api/v1/orders/{number}/messages` (owner or `X-Order-Token`; rate limit 30 per 10 min per IP+order). Admin API: `/api/v1/admin/orders/{id}/messages`.
  - `GET ?since=` polls for new messages; **a GET marks the conversation read for that side**, and so does writing. The server-rendered first view uses `peekMessages` (doesn't mark read). The ChatBox polls every 5 s while the page is visible.
  - Unread is computed with raw SQL: messages from the other side newer than `adminLastReadAt` / `customerLastReadAt`. The admin nav badge = new orders + orders with unread messages, polled every 20 s via `/api/v1/admin/notifications`. The customer sees unread on the order page, in My orders and as a dot on the account icon.
  - Emails (`src/server/email/chat-notification.ts`) go to the other side: the customer in their order language with a link to `#chat`, the admin in English. At most one per order per 15 min (`adminNotifiedAt` / `customerNotifiedAt`, claimed atomically), and none if the recipient read the chat in the last 60 s (they're on it).
- **Order links**: the token is `HMAC-SHA256(JWT_SECRET, "order-link:" + orderId)` (`src/server/auth/order-link.ts`), so any email can include the link. Only its hash is stored. Changing JWT_SECRET invalidates existing order links.
- `docs/Nouvo-Look-Progress-and-Testing.docx`: phase-by-phase summary, test checklists with checkboxes, and a check against the original brief. Regenerate with `docs/progress-doc-generator.js` (needs the `docx` npm package, not a project dependency). Update it at the end of each phase.
- **Emails** all use `src/server/email/layout.ts`:
  - order confirmation, chat, and order status (`order-status.ts`: PAID, OUT_FOR_DELIVERY, COMPLETED, CANCELLED in the customer's language, sent only the first time an order reaches a status)
  - new-order alert to the admin (`new-order-admin.ts`)
  - password reset (`password-reset.ts`).

  All are best-effort: failures are logged and never block the action.
- **Forgot password** (customers only; the admin resets via .env):
  - `POST /api/v1/auth/password/forgot` always answers 202 (no account leak) and is rate-limited to 5 per hour per IP.
  - `POST /api/v1/auth/password/reset` takes a single-use token valid 1 hour. Requesting a new link invalidates older ones. A reset revokes all the customer's sessions.
  - Pages: `/[locale]/account/forgot`, `/[locale]/account/reset?token=`.
- **Policy pages** `/[locale]/privacy|terms|returns`: content in `src/content/legal.ts` (EN/FR drafts for the owner to review; a test checks that both have the same structure). **Contact page** `/[locale]/contact` shows Settings contact fields (email, phone with Call/WhatsApp, Instagram/Facebook https links on those domains); empty fields are hidden. The footer links all of them.
- `src/app/icon.svg` (favicon); `src/app/robots.ts` disallows the admin, the API, and the cart, checkout, account, order and wishlist pages.
- **Production**: `Dockerfile.prod` + `docker-compose.prod.yml` (project `thrift-site-prod`, no Mailpit, `restart: unless-stopped`, `docker/entrypoint.prod.sh` runs migrate + seed, then `next start`). HTTPS goes in a reverse proxy in front. See README "Going live".
- Lighthouse (production build, mobile): shop performance 89–97, product 93, contact 90, cart 97; accessibility 100; best practices 100. `rose-600` is `#a65853` (5.07:1 with white text); don't lighten it.
- **Storage drivers**: `STORAGE_DRIVER=local` (default, disk volume) or `database` (`src/server/storage/database.ts`, files in the `StoredFile` table, for hosts without a persistent disk such as Render's free tier).
- **Emails are skipped** (and logged) when `SMTP_HOST` is empty (`emailEnabled()` in `src/server/email/mailer.ts`).
- **Render demo**: `render.yaml` blueprint (free web service from `Dockerfile.prod` + free Postgres, Frankfurt; database storage; emails off until SMTP is set in the dashboard: Brevo on port 2525, since Render's free plan blocks 25/465/587; no code change needed; see README "Turning on emails"; sample data). `npm start` listens on `$PORT` (Render uses 10000). `docker/entrypoint.prod.sh` sets `APP_URL` from `RENDER_EXTERNAL_URL` when it's not set. This was verified with a local simulation (fresh DB, port 10000, restart keeps photos).
- Admin UI: server components read through services; client components (`src/components/admin/*`) change data through the API using `src/lib/admin-api.ts` (which refreshes the session automatically on a 401).
- `src/proxy.ts`: Next 16 "proxy" (formerly middleware). It guards `/admin/*` (redirect to login, or silent refresh via `/admin/session/refresh`) and `/api/v1/admin/*` (401/403). Route handlers re-check with `requireAdmin()`.
- Import `z` from `@/server/http/zod` in API schemas, so `.openapi()` is available.

## Key decisions
- **Money**: integer whole rupees. Percentage discounts round half-up to the nearest rupee.
- **Auth**: access JWT (HS256, 15 min) + opaque refresh token (30 days, stored as a sha256 hash, rotated on every use; reusing a rotated token revokes all of that user's sessions).
  - Website: httpOnly `nl_access` / `nl_refresh` cookies (SameSite=Lax), plus an Origin check on cookie-authenticated POSTs (CSRF).
  - Mobile/API ("token mode"): send `X-Auth-Mode: token` on login to receive tokens in the body; send `refreshToken` in the body to refresh; use `Authorization: Bearer`.
  - Login rate limit: 10 failures per 15 min per IP+email (in-memory).
- **Single admin**: created and synced by `prisma/seed.ts` from `ADMIN_*` env vars. The password is only (re)set on first creation or with `ADMIN_RESET_PASSWORD=true`.
- **Admin UI is English-only**. Only the customer-facing site is bilingual. (Confirm with the owner if this should change.)
- **Full schema defined in phase 1** (`prisma/schema.prisma`); features using each table come in later phases.
  - Drafts can be incomplete (`categoryId`, `condition` nullable; title/description/price default empty or 0). `publishProblems()` lists what's needed before going on sale, and an AVAILABLE item must stay complete when edited.
  - Product status changes are conditional updates (`updateMany where status = …`), so two simultaneous actions can't both succeed.
  - Releasing the **only** item of an order is refused; the admin cancels the order instead.
  - Offline sale: customerName + paymentMethod are required; final price defaults to today's price and can't exceed the listed price; the sale date can be in the past (stored as midday Mauritius time) but not in the future.
  - Batch defaults only pre-fill new items; editing them later doesn't change existing items. Deleting a batch keeps its products.
  - Category deletion is refused while it has (non-deleted) products; the admin can untick "Active" instead.
  - Photo uploads: one file per request. `experimental.proxyClientMaxBodySize` is raised to 16 MB because the proxy buffers request bodies, with a 10 MB default.
  - Discount dates are entered as calendar days in Mauritius time: start inclusive, end inclusive in the UI (stored exclusive, as 00:00 the next day).
  - Percentage discount: 1–90%. Sale price must be lower than the price. An invalid or expired discount gives the normal price.
  - iPhone HEIC photos usually can't be decoded by the prebuilt sharp, so the error message explains how to switch the iPhone to JPEG ("Most Compatible"). Safari usually converts to JPEG on upload anyway.
  - Sizes: `letterSizes LetterSize[]` / `euSizes Int[]`, holding 0–2 **adjacent** values each (e.g. S/M, 36/38).
  - Products are soft-deleted (`deletedAt`). `OrderItem` holds a full snapshot (details, copied photo key, prices) so sales history survives product edits and deletes.
  - Offline sales (Instagram, in person) are `Order` rows with `source=OFFLINE`, so they appear in the sales history.
  - Order statuses: PLACED, PAID, OUT_FOR_DELIVERY, COMPLETED, CANCELLED. Order items: ACTIVE, RELEASED, SOLD. Releasing one item recalculates the order totals; the delivery fee stays as it was.
  - Reserved items stay visible in the shop with a "Reserved" badge. Sold items show a "Sold" badge for `Setting.soldVisibleDays` (default 2), filtered at query time with no cron job.
  - Checkout email is required (guests get a private order link by email).
- **Tests** use a separate `thrift_test` database (created by `docker/db-init`). `tests/helpers.ts#resetDb` uses DELETE with FK checks paused, because TRUNCATE is very slow on Docker volumes.
- In route handlers, **redirect with relative `Location` headers**: inside Docker, `req.url` is `0.0.0.0:3000`.
- Route files (`route.ts`) must only export HTTP handlers; put helpers in services.
- Shop visibility: not deleted AND (AVAILABLE or RESERVED or SOLD with `soldAt` within `soldVisibleDays`). Drafts and hidden items never show. Reserved and sold items are dimmed with a badge and can't be ordered.
- Shop filtering: category, size, condition and search run in SQL. Price range, "on sale" and price sorting use the *current* discounted price, so they run in memory on that subset. That's fine for a single seller's catalogue (hundreds to a few thousand live items); revisit if it grows much larger.
- Size filters: a piece matches if any of its letter OR EU sizes is selected. Search matches all words against EN/FR title, brand and EN/FR category name.
- Inactive categories are hidden from the shop's category chips, but their products stay visible. Chips only show categories that currently have visible items.
- Product text: French title/description fall back to English when empty. Size notes are a single free-text field, shown as typed.
- Images on customer pages are plain `<img>` with `srcset` (600px thumb / 1600px large), already optimized on upload, so next/image isn't used.
- **Back to shop keeps filters**: product cards link to `/product/{slug}?from=<shop query>`. The product page rebuilds the back link with `shopBackSearch()` (`src/server/services/shop.ts`), which re-parses it through `ShopQuery`, so only valid filters survive and it can't become an outside link. The product page's canonical URL leaves `from` out.
- **Cart drawer** (`src/components/shop/cart/`):
  - `CartDrawerProvider` wraps the customer layout. The layout passes the server-computed cart `count`, and `router.refresh()` keeps it current; there's no other client cart store.
  - Context: `open/close/toggle/add/remove`. `add()` POSTs `/api/v1/cart/items`, opens the drawer and fires the `nl:cart-added` window event.
  - On `lg+` the page wrapper gets `lg:mr-[360px]` (pushes content left), and open/closed is remembered in localStorage (`nl_cart_drawer`). Below `lg` the drawer is an overlay with a backdrop.
  - The drawer and the floating bag button are hidden on /cart and /checkout. The header cart icon is still a real `/cart` link (works without JS).
- **Quick add** (`QuickAddButton`): rendered beside the card's `<Link>`, never inside it, and only for AVAILABLE items. The shop page passes `inCart` from one cartItem query. `AddToCartButton` (product page) uses the same `add()`.
- **Mimi, the mascot** (`src/components/shop/mimi/`, CSS + SVG and the Web Animations API, no library):
  - `MimiFigure` draws her by pose name (`stand walk wave cheer peek jump pull sleep pose tryon`). It's a **stand-in** styled after the owner's reference `chibbigirl.avif` (pigtails, round sunglasses, white tee, denim overalls). The owner will supply transparent PNG poses; `MimiFigure` then renders `/mimi/<pose>.webp` instead, and the behaviours stay the same. `chibbigirl.avif` itself is not committed.
  - `Mimi` (in the header): a requestAnimationFrame loop for walk and idle, pupils follow the pointer, hops toward clicks, waves with a random `mascot.line*` bubble when clicked, cheers on `nl:cart-added`. Size: 40×56 on `sm+`, 32×45 on phones (the logo is 1.45rem on phones to make room).
  - **Computer only** (`(min-width:1024px) and (hover:hover) and (pointer:fine)`): naps after 25 s without pointer, key or scroll activity. Every 18–35 s (first after 9–16 s), if the page is visible, nobody is typing and the phone-style drawer isn't open, she has an adventure (`adventures.tsx`):
    - peek from behind an available photo with puppy eyes (rendered behind the photo, which is `z-[1]`, with hands in front; clicking her opens the product)
    - hop across 2–3 photos
    - try on a piece (holds a mini copy of the photo, then cheers)
    - pull the floating cart tab (`[data-cart-tab]`)
    - a sunglasses pose
  - Cards opt in with `data-mimi-card`, `data-available` and `data-mimi-img`. In development, `window.__mimi("peek" | "hop" | "tryon" | "pull" | "pose")` starts one on demand.
  - **3D corner Mimi** (`Mimi3DCorner.tsx` + `mimi3d-scene.ts`, three.js, added at the owner's request alongside the header Mimi): she sits on a cushion in the bottom-left corner tossing a beach ball and watching it, swinging her feet and blinking. She's built from simple shapes with toon shading, and wears a Santa hat at Christmas instead of the sunglasses. Clicking her makes her wave.
    - Computer only (same media query), never with reduced motion.
    - three.js is imported after `load` and an idle callback, so it doesn't slow the first paint.
    - She pauses when the tab is hidden, and fades out (paused) while the footer is visible so she never covers its links.
    - Without WebGL she simply doesn't appear.
  - With reduced motion none of this runs. Headless Chrome reports no mouse, so to test the computer-only parts start it with `--blink-settings=primaryHoverType=2,primaryPointerType=4,availableHoverTypes=2,availablePointerTypes=4`.
- **Festive themes**:
  - Looks are ready-made in code (`src/lib/themes.ts`). The admin edits only the banner (EN/FR, optional link) and the dates, on `/admin/themes`.
  - Data: `Theme` table (`key` CHRISTMAS | VALENTINE | DIWALI | CNY). Rows are created on first read with default banners and default dates (Christmas 1–26 Dec, Valentine's 7–14 Feb, the next upcoming; Diwali and CNY have no dates). `Setting.themeMode` is `AUTO` (by dates; overlapping dates → the one that started last), `OFF`, or a key to force it.
  - Dates are Mauritius calendar days, end included (stored exclusive), sent to the API as `YYYY-MM-DD`. A banner link is a site path (`/…`, not `//`) or an `https://` URL; empty FR text falls back to EN; empty EN text means no banner strip.
  - Service `src/server/services/themes.ts` (`activeTheme(locale, now)`).
  - API: `GET/PATCH /api/v1/admin/themes`, `PUT /api/v1/admin/themes/{key}`, and public `GET /api/v1/theme`.
  - The customer layout sets `<html data-theme>`, which overrides the `rose-*`/`blush-*` CSS variables in `globals.css` (white text stays at least 5:1). It also renders:
    - `ThemeBanner` (animated strip above the header)
    - `ThemeDecorations` (fixed, non-clickable, z-[5]: snow / hearts / sparkles / lanterns; half as many on phones; none with reduced motion)
    - `HeaderTrim` (garland under the header)
    - Mimi's costume (`MimiFigure costume`, read via `useThemeSlug()`)
  - The admin pages are never themed.
- **Wishlist** (`src/server/services/wishlist.ts`, `Wishlist` + `WishlistItem` tables): works like the cart.
  - A customer's list belongs to the account; a guest list uses a random token: the `nl_wish` httpOnly cookie (1 year), or the `X-Wishlist-Token` header (send `X-Auth-Mode: token` on the first add to get `wishlistToken`). Only the token hash is stored.
  - Login and register merge a guest list into a CUSTOMER account and clear the cookie (an admin login leaves it alone). Max 100 pieces.
  - Only pieces the shop shows can be added; the list shows only pieces still visible.
  - API: `GET /api/v1/wishlist`, `POST /api/v1/wishlist/items`, `DELETE /api/v1/wishlist/items/{productId}`.
  - UI: `WishlistButton` (heart on cards, beside the Link like `QuickAddButton`, and on the product page; fires `nl:wish-added`, and Mimi cheers). Page `/[locale]/wishlist`. The header heart shows from `sm` up; on phones there's no room (Mimi needs it), so the shop shows a "♥ Saved (n)" link next to the item count instead, and the footer links it too.
- **Home button** (`HomeButton`, header): a house icon before search, added because testers didn't realise the logo links home (it still does). Highlighted with `aria-current="page"` on the shop home. To fit phones, header icons are `w-7` below 360px, `w-8` below `sm`, `w-10` from `sm`; below 360px the logo is 1.2rem and Mimi's header spot is hidden (no room).
- **"You may also like"**: `similarProducts()` in `shop.ts`. Available pieces only, same category first, ranked by shared sizes then newest, topped up from other categories when fewer than 4. Shown as a scrolling row on the product page; API `GET /api/v1/products/{slug}/similar`.
- **"New" badge**: `isNew` on shop cards and products = AVAILABLE and `publishedAt` within `Setting.newBadgeDays` (default 7, 0 = off, admin Settings, 0–60).
- **Share** (`ShareButton`, product page): the phone's share sheet (coarse pointer + `navigator.share`), otherwise a menu with WhatsApp (`wa.me/?text=`) and Copy link. Shares the canonical product URL.
- **Admin dashboard** (`src/server/services/dashboard.ts`):
  - sales today / this week (Monday start) / this month, and this month against the same days last month (±%)
  - sales by category this month (`salesByCategory` in `sales.ts`, snapshot category names)
  - slow movers: AVAILABLE for more than 60 days
  - most wished-for: available pieces with the most hearts
- Seed: default categories are added when none exist. With `SEED_SAMPLE_DATA=true` (demo sites only), `prisma/sample-data.ts` uses the real services:
  - On an empty shop it adds 13 sample products with free Unsplash photos (`prisma/sample-photos/`, credits in `CREDITS.md`) plus a sample batch with placeholder drafts.
  - If the shop still holds the old placeholder samples (matched by `LEGACY_SAMPLE_TITLES`), it soft-deletes them and adds the photo samples once. This is how the Render demo upgrades.
  - A shop with any other products is never touched.
- Docker creates an empty root-owned `.next/` on the host (the mount point for the `next_cache` volume). To run `next build` on the host, copy the project elsewhere first.
