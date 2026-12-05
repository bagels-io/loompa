#!/usr/bin/env bash
# Deploy on bagels-prod. deploy.bagels.io runs this in the site folder after
# `git reset --hard origin/<branch>` (bagels-io/infra: sites/<domain>.yml, `deploy: deploy.sh`).
# It builds, tests, migrates on first request, and (re)starts the PM2 process in ecosystem.config.cjs.
set -euo pipefail
cd "$(dirname "$0")"

NAME=loompa
PORT="${PORT:-3292}"   # keep in step with ecosystem.config.cjs and the infra site file

npm ci --no-audit --no-fund
npm test
npm run build
# Turbopack's build cache only speeds up the next build; don't keep it on the server.
rm -rf .next/cache
mkdir -p data   # the SQLite database (gitignored, kept across deploys)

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
