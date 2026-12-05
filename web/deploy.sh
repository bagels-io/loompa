#!/usr/bin/env bash
# Deploy on bagels-prod. deploy.bagels.io runs this in the site folder (the repo root) after
# `git reset --hard origin/<branch>` (bagels-io/infra: sites/<domain>.yml, `deploy: deploy.sh`).
# The app lives in web/. It builds, tests, migrates on first request, and (re)starts the PM2
# process in web/ecosystem.config.cjs.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/web"

NAME=loompa
PORT="${PORT:-3292}"   # keep in step with web/ecosystem.config.cjs and the infra site file

# The site folder's .env (production settings) is kept at the repo root; Next reads web/.env.
if [ -f "$ROOT/.env" ]; then ln -sf "$ROOT/.env" .env; fi

npm ci --no-audit --no-fund
npm test
npm run build
# Turbopack's build cache only speeds up the next build; don't keep it on the server.
rm -rf .next/cache
mkdir -p "$ROOT/data"   # the SQLite database (gitignored, kept across deploys; DATA_DIR in ecosystem)

PORT="$PORT" pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

# /up checks the app and its database (and applies any new migration).
for _ in $(seq 1 15); do
  if curl -sf -o /dev/null "http://127.0.0.1:$PORT/up"; then
    echo "Deployed: $NAME serving on port $PORT"
    exit 0
  fi
  sleep 1
done
echo "WARNING: $NAME not answering on port $PORT. Check: pm2 logs $NAME" >&2
exit 1
