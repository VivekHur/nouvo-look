# Nouvo Look

An online shop for pre-loved women's clothing in Mauritius, in English and French. Every item is one-of-a-kind. Customers browse and order; the owner manages stock, orders and payments in the admin.

> **Status:** All 7 phases built. The shop is ready to test end to end and to go live (see “Going live”).
>
> Progress and test checklist: [docs/Nouvo-Look-Progress-and-Testing.docx](docs/Nouvo-Look-Progress-and-Testing.docx)

## Requirements

- **Docker** with Docker Compose v2
  - Linux: Docker Engine
  - Windows: Docker Desktop with the WSL2 backend. Keep the project **inside the WSL filesystem** (e.g. `~/nouvo-look`), not under `/mnt/c/...`, or file watching and performance will suffer.
- **Git**

Everything else (Node.js, PostgreSQL, Mailpit) runs inside Docker.

## Running locally

```bash
git clone <repo-url> nouvo-look
cd nouvo-look
cp .env.example .env      # then edit .env (see below)
docker compose up         # add -d to run in the background
```

The first start takes a few minutes while images build. Later starts take seconds.

On every start, the app automatically:
1. installs dependencies if `package-lock.json` changed
2. applies database migrations
3. runs the seed script. It's safe to run repeatedly. It creates:
   - the admin account and default settings (delivery fee Rs 100, sold items visible for 2 days)
   - default categories (Dresses, Tops, Skirts, Jeans, Trousers, Jackets, Accessories) if there are none
   - with `SEED_SAMPLE_DATA=true`: 13 sample products with real photos (free Unsplash photos in `prisma/sample-photos/`, credits in `CREDITS.md`), and a sample batch with 3 drafts. These are added only when the shop has no products, or still has the older placeholder samples, which are then replaced. Set it to `false` for real use.

### Editing `.env`

Replace each value marked `CHANGEME`:

| Variable | What it is |
|---|---|
| `POSTGRES_PASSWORD` | Database password. Use letters and digits only. |
| `JWT_SECRET` | A long random string. Generate one with `openssl rand -base64 48`. Don't change it once the shop is live: it also secures customers' private order links. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Your admin login (password at least 8 characters) |

If a port is already in use on your machine, change `WEB_PORT`, `DB_PORT`, `MAILPIT_UI_PORT` or `MAILPIT_SMTP_PORT`.

### Addresses

| What | URL |
|---|---|
| Website (shop) | http://localhost:3001 (opens /en or /fr depending on the browser language) |
| Admin | http://localhost:3001/admin |
| API documentation | http://localhost:3001/api/docs |
| OpenAPI JSON | http://localhost:3001/api/openapi.json |
| Mailpit (catches all emails in development, e.g. order confirmations) | http://localhost:8026 |
| PostgreSQL (for a database GUI) | `localhost:5434`, credentials from `.env` |

### Admin password

- The admin is created on first start from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- After that, changing `ADMIN_PASSWORD` does nothing **unless** you also set `ADMIN_RESET_PASSWORD=true` and restart (`docker compose restart web`). Set it back to `false` afterwards. A reset logs out all existing sessions.
- Changing `ADMIN_EMAIL` and restarting renames the admin account. There is only ever one admin.

## Photos

- Accepted: JPEG, PNG and WebP, up to 15 MB each, max 12 photos per product.
- On upload, each photo is rotated upright, **all metadata (including GPS location) is removed**, and it's converted to WebP (a 1600 px version plus a 600 px thumbnail).
- iPhone: the browser usually converts photos to JPEG automatically. If you get a "HEIC" error, on the iPhone go to **Settings › Camera › Formats** and choose **Most Compatible**.
- Photos are stored in the `thrift-site_uploads` Docker volume (see Backups).

## Common commands

```bash
docker compose up -d                 # start in the background
docker compose logs -f web           # follow app logs
docker compose down                  # stop (data is kept)
docker compose down -v               # stop and DELETE all data (database, uploads)

docker compose exec web npm test     # run the automated tests
docker compose exec web npm run typecheck

# After editing prisma/schema.prisma, create a migration:
docker compose exec web npx prisma migrate dev --name describe-change
```

## Going live

The production setup builds an optimized version of the site (no hot reload) and runs it with the database. Mailpit is not included; emails go through a real email provider.

**1. A server.** Any Linux server (VPS) with Docker and Docker Compose, e.g. 2 GB RAM. Point your domain (e.g. `nouvolook.mu`) at it.

**2. HTTPS.** Put an HTTPS reverse proxy in front of port `WEB_PORT`, for example the one your host provides, or Caddy/Nginx with a free Let's Encrypt certificate. The site sets secure cookies automatically when `APP_URL` starts with `https://`.

**3. `.env` on the server** (copy `.env.example` and fill in):

| Variable | Production value |
|---|---|
| `APP_URL` | Your public address, e.g. `https://nouvolook.mu` (used in email links and photos) |
| `POSTGRES_PASSWORD`, `JWT_SECRET` | New long random values (never reuse the development ones). **Don't change `JWT_SECRET` later**: it also secures customers' private order links. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your real admin login |
| `SEED_SAMPLE_DATA` | `false` (no sample products) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | From your email provider (e.g. Brevo, Mailgun, Amazon SES, or your domain's mail host). `MAIL_FROM` must be an address on a domain the provider has verified. |

**4. Start it:**

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f web     # check it started
```

To update after pulling new code, run the same `up -d --build` command. Migrations run automatically on start.

**5. After the first start:** log in at `/admin`, upload your payment QR code, set the delivery fee, fill in the contact details, and add categories and products. Then place a test order with Pay on delivery, check that the emails arrive, and cancel it.

**6. Backups:** same commands as below, with `-f docker-compose.prod.yml` added after `docker compose`, and the volume names `thrift-site-prod_pgdata` / `thrift-site-prod_uploads`. Schedule them daily (e.g. with cron) and keep copies off the server.

**Before going live, review** the policy texts in `src/content/legal.ts` (privacy, terms, returns; drafts in English and French).

## Demo on Render (free)

`render.yaml` is a Render blueprint: it creates the website (from `Dockerfile.prod`) and a free PostgreSQL database in Frankfurt.

1. Sign in at [render.com](https://render.com) with your GitHub account.
2. **New + › Blueprint**, pick the `nouvo-look` repository, and click **Connect**.
3. Enter `ADMIN_EMAIL` and `ADMIN_PASSWORD` when asked (at least 8 characters). `JWT_SECRET` is generated for you.
4. Click **Apply**. The first build takes about 5–10 minutes. The site is at the address Render shows (e.g. `https://nouvo-look.onrender.com`); the admin is at `/admin`.

How the demo is set up:
- **Photos are stored in the database** (`STORAGE_DRIVER=database`), because free Render services have no persistent disk.
- **Emails are off** until you add an email provider (see “Turning on emails” below).
- **Sample products** are added on the first start (`SEED_SAMPLE_DATA=true`). A demo that still has the older placeholder samples gets them replaced by the photo samples on its next start.

Free-tier limits:
- The site **sleeps after 15 minutes** without visitors and takes about a minute to wake up.
- **The free database is deleted 30 days after creation** (with a 14-day grace period), so don't put real orders on it.

Upgrading the web service and the database to paid plans in the Render dashboard removes these limits.

### Turning on emails (Brevo, free)

The shop already sends its emails (order confirmation, new-order alert to you, status changes, chat, password reset); it just needs an email provider. Brevo's free plan allows 300 emails a day. Render's free plan blocks the usual email ports, so use port **2525**.

1. Sign up at [brevo.com](https://www.brevo.com).
2. **Senders, Domains & Dedicated IPs › Senders › Add a sender**: enter an address you own (e.g. your Gmail) and click the link Brevo emails you.
3. **SMTP & API › SMTP**: note the **Login** (looks like `xxxx@smtp-brevo.com`, not your account email) and click **Generate a new SMTP key** (copy it; it's shown once).
4. In Render, open the web service › **Environment**, add these and click **Save, rebuild and deploy**:

| Variable | Value |
|---|---|
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `2525` |
| `SMTP_USER` | the Brevo SMTP login |
| `SMTP_PASSWORD` | the Brevo SMTP key |
| `MAIL_FROM` | `Nouvo Look <the address you verified>` |

5. Place a test order with your own email. You should get the confirmation, and `ADMIN_EMAIL` the new-order alert. Check the spam folder too. If nothing arrives, look for `[email]` lines in the service's **Logs**.

Without a domain of your own, emails sent “from” a Gmail address may land in spam. That's fine for a demo. Once you have a domain (e.g. `nouvolook.mu`), add it in Brevo under **Domains**, put the DNS records it shows at your domain host, and change `MAIL_FROM` to e.g. `Nouvo Look <hello@nouvolook.mu>`.

You can try the same settings locally first: put them in `.env`, run `docker compose restart web`, then put the Mailpit values back.

## Shopper extras

- **Home button:** a house icon in the header takes shoppers back to the shop (the logo still does too).
- **Endless scrolling:** the shop loads the next 24 pieces by itself as shoppers scroll. The "Show more" button stays as a fallback.
- **Saved pieces (hearts):** shoppers tap the heart on any piece to save it. Guests' hearts are kept on their device; once they log in, they're kept in their account and follow them to other devices. On phones a "♥ Saved" link appears next to the item count.
- **You may also like:** each product page suggests similar available pieces (same category and sizes first).
- **"New" badge:** pieces you've just put on sale show "New" for 7 days. Change this in **Settings** (0 turns it off).
- **Share:** a share button on each product (WhatsApp, copy link, or the phone's share menu).
- **3D Mimi:** on computers, a little 3D Mimi sits in the bottom-left corner playing with a ball (click her and she waves). The original Mimi by the logo is unchanged.
- **Dashboard:** the admin home now shows sales today, this week and this month (compared with last month), sales by category, slow movers (on sale more than 60 days) and the most wished-for pieces.

## Festive themes

In the admin, **Themes** switches the shop into a festive look: Christmas, Valentine's Day, Diwali or Chinese New Year. A theme brings:
- an animated banner with your message (English and French, optional link)
- theme colours
- light decorations (snow, hearts, sparkles, lanterns)
- a costume for Mimi

Choose **Automatic** to let each theme run during its dates, **Off** for none, or force one theme now. Christmas (1–26 Dec) and Valentine's (7–14 Feb) come with dates already set. Diwali and Chinese New Year change every year, so set their dates yourself.

## Backups

The data lives in two Docker volumes: **`thrift-site_pgdata`** (database) and **`thrift-site_uploads`** (photos). Back up both.

### Back up

```bash
mkdir -p backups
STAMP=$(date +%Y%m%d-%H%M)

# Database (compressed custom format)
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > backups/db-$STAMP.dump

# Uploaded images
docker run --rm -v thrift-site_uploads:/data:ro -v "$PWD/backups":/backup alpine:3.20 \
  tar czf /backup/uploads-$STAMP.tar.gz -C /data .
```

Copy the `backups/` folder somewhere safe, such as an external drive or cloud storage. It is git-ignored.

### Restore

```bash
# Database (replaces current data)
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/db-YYYYMMDD-HHMM.dump

# Uploaded images
docker run --rm -v thrift-site_uploads:/data -v "$PWD/backups":/backup alpine:3.20 \
  sh -c "tar xzf /backup/uploads-YYYYMMDD-HHMM.tar.gz -C /data"

docker compose restart web
```

## Project layout

```
prisma/              database schema, migrations, seed script
src/app/             Next.js pages and API routes
  api/v1/            REST API (also used by the future mobile app)
  admin/             admin pages
src/server/          business logic (services), auth, HTTP helpers, OpenAPI
src/proxy.ts         route guard for /admin and /api/v1/admin
tests/               automated tests (unit + integration)
docker/              entrypoint script and database init
```
