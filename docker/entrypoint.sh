#!/bin/sh
set -e
cd /app

# Reinstall dependencies when package-lock.json changes
# (node_modules lives in a Docker volume, separate from the host).
LOCK_HASH=$(sha256sum package-lock.json | cut -d' ' -f1)
if [ ! -f node_modules/.lock-hash ] || [ "$(cat node_modules/.lock-hash)" != "$LOCK_HASH" ]; then
  echo "[entrypoint] Installing dependencies..."
  npm ci
  echo "$LOCK_HASH" > node_modules/.lock-hash
fi

echo "[entrypoint] Generating Prisma client..."
npx prisma generate

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

echo "[entrypoint] Seeding (safe to run every start)..."
npx prisma db seed

mkdir -p "${UPLOADS_DIR:-/data/uploads}"

exec "$@"
