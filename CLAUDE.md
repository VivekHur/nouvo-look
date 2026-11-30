# CLAUDE.md: Nouvo Look

A bilingual (EN/FR), mobile-first shop for second-hand women's clothing in Mauritius. A single owner/admin sells her own stock; every item is one-of-a-kind (quantity 1). Currency: Mauritian Rupee (Rs).

## Working rules (from the owner)
- Only build what is specified. If something is unclear or missing, **ask** instead of guessing.
- **Ask before adding any new library or service.**
- Build one phase at a time. **Don't start the next phase until the owner confirms the current one works.**
- End of each phase: `docker compose up` works from a clean start, tests pass, give a short manual test checklist, update this file + README, commit, and push to GitHub (`VivekHur/nouvo-look`, public).
- Secrets go only in `.env` (git-ignored). Keep `.env.example` in sync.

## Current status
- [x] Phase 1: project setup, database (full schema), admin login, API docs skeleton, tests
- [ ] Phase 2: products, photos, categories, batches, discounts, settings (admin)
- [ ] Phase 3: customer browsing, filters, product page, language switcher
- [ ] Phase 4: cart, checkout (QR / pay on delivery, map pin), reservation, customer accounts
- [ ] Phase 5: admin orders dashboard, sales history (filters, totals, CSV)
- [ ] Phase 6: order chat (polling), unread indicators
- [ ] Phase 7: polish, emails, policy pages, performance

## Stack
- **Next.js 16** (App Router, Turbopack) + **TypeScript** + **Tailwind CSS v4**. A single app serves both the web UI and the REST API.
- **PostgreSQL 16** + **Prisma 7** (`prisma-client` generator → `src/generated/prisma`, git-ignored; uses the `@prisma/adapter-pg` driver adapter; DB URL configured in `prisma.config.ts`).
- **Zod 4** for validation, plus **@asteasolutions/zod-to-openapi** for docs. The Scalar UI is loaded from the jsdelivr CDN at `/api/docs`.
- **jose** (JWT) + **argon2** (password hashing).
- **Vitest** for tests.
- Docker Compose project `thrift-site`: `web` (host port 3001), `db` (5434; 5433 was taken on the dev machine), `mailpit` (UI 8026, SMTP 1026). Ports are configurable in `.env`.
- Approved for later phases (not installed yet): next-intl, sharp, nodemailer, leaflet + react-leaflet, yet-another-react-lightbox.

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
  - Sizes: `letterSizes LetterSize[]` / `euSizes Int[]`, holding 0–2 **adjacent** values each (e.g. S/M, 36/38).
  - Products are soft-deleted (`deletedAt`). `OrderItem` holds a full snapshot (details, copied photo key, prices) so sales history survives product edits and deletes.
  - Offline sales (Instagram, in person) are `Order` rows with `source=OFFLINE`, so they appear in the sales history.
  - Order statuses: PLACED, PAID, OUT_FOR_DELIVERY, COMPLETED, CANCELLED. Order items: ACTIVE, RELEASED, SOLD. Releasing one item recalculates the order totals; the delivery fee stays as it was.
  - Reserved items stay visible in the shop with a "Reserved" badge. Sold items show a "Sold" badge for `Setting.soldVisibleDays` (default 2), filtered at query time with no cron job.
  - Checkout email is required (guests get a private order link by email).
- **Tests** use a separate `thrift_test` database (created by `docker/db-init`). `tests/helpers.ts#resetDb` uses DELETE with FK checks paused, because TRUNCATE is very slow on Docker volumes.
- In route handlers, **redirect with relative `Location` headers**: inside Docker, `req.url` is `0.0.0.0:3000`.
