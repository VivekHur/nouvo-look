#!/bin/sh
set -e
cd /app

echo "[entrypoint] Applying database migrations..."
n=0
until npx prisma migrate deploy; do
  n=$((n + 1))
  if [ "$n" -ge 12 ]; then echo "[entrypoint] Database not reachable, giving up."; exit 1; fi
  echo "[entrypoint] Database not ready yet, retrying in 5s..."
  sleep 5
done

echo "[entrypoint] Seeding (admin account, settings, default categories)..."
npx prisma db seed

mkdir -p "${UPLOADS_DIR:-/data/uploads}"
exec "$@"
