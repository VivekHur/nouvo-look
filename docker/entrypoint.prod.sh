#!/bin/sh
set -e
cd /app

# On Render, the public address is provided as RENDER_EXTERNAL_URL.
if [ -z "$APP_URL" ] && [ -n "$RENDER_EXTERNAL_URL" ]; then
  export APP_URL="$RENDER_EXTERNAL_URL"
fi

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

[ "$STORAGE_DRIVER" = "database" ] || mkdir -p "${UPLOADS_DIR:-/data/uploads}"
exec "$@"
