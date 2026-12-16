#!/usr/bin/env bash
# Deploy on bagels-prod. deploy.bagels.io runs this in the site folder after
# `git reset --hard origin/<branch>` (bagels-io/infra: sites/<domain>.yml, `deploy: deploy.sh`).
#
# Each deploy is built in its own release folder (~/loompa-releases/<time>-<commit>) while the
# running app keeps serving the previous one; then ~/loompa-current is pointed at the new
# release and pm2 restarts the app from there. Building in place swapped node_modules and .next
# under the live server, and requests during a deploy failed ("Cannot find module", "client
# reference manifest does not exist", /500 ENOENT; infra card #296). A failed build or test
# leaves the live site untouched.
#
# The site folder (~/loompa.bagels.io) stays the git checkout and holds what every release shares:
# .env and data/ (the SQLite database and data/captures/, the screenshots), linked into each release.
# The last 2 releases are kept; to roll back by hand:
#   ln -sfn ~/loompa-releases/<older> ~/loompa-current && pm2 restart loompa
set -euo pipefail
cd "$(dirname "$0")"

NAME=loompa
PORT="${PORT:-3292}"   # keep in step with ecosystem.config.cjs and the infra site file
SITE=$(pwd -P)
RELEASES="$HOME/$NAME-releases"
CURRENT="$HOME/$NAME-current"
KEEP=2

mkdir -p data "$RELEASES"   # data/: the SQLite database (gitignored, kept across deploys)
REL="$RELEASES/$(date -u +%Y%m%d-%H%M%S)-$(git rev-parse --short=7 HEAD)"
PREV=$(readlink -f "$CURRENT" 2>/dev/null || true)

# A release that fails (install, tests, build) is removed; the live one is never touched.
trap 'rm -rf "$REL"' ERR

# A full clone (local, hard-linked objects), so next.config.ts can count commits for the version.
git clone -q "$SITE" "$REL"
git -C "$REL" remote set-url origin "$(git remote get-url origin)"
ln -s "$SITE/.env" "$REL/.env"

# One build at a time on this server: RAM is tight.
exec 9>"$HOME/.next-build.lock"
flock 9

cd "$REL"
# Same lock file as the live release: hard-link its node_modules (fast, no extra disk).
if [ -n "$PREV" ] && [ -d "$PREV/node_modules" ] && cmp -s package-lock.json "$PREV/package-lock.json"; then
  cp -al "$PREV/node_modules" node_modules
else
  npm ci --no-audit --no-fund
fi
npm test
rm -rf data && ln -s "$SITE/data" data   # after the tests, so they never see the live database
npm run build
# Turbopack's build cache only speeds up the next build; don't keep it on the server.
rm -rf .next/cache

flock -u 9
trap - ERR

ln -sfn "$REL" "$CURRENT"

# pm2 runs the app from $CURRENT, so a restart picks up the new release. If it runs from anywhere
# else (the old in-place site folder), start it afresh from $CURRENT.
# (jlist's JSON is its last line: a pm2 daemon that has just started prints a banner first.)
CWD=$(pm2 jlist 2>/dev/null | tail -n 1 | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{let l=[];try{l=JSON.parse(d)}catch{}const p=l.find(p=>p.name===process.argv[1]);console.log(p?p.pm2_env.pm_cwd:"")})' "$NAME")
if [ "$CWD" = "$CURRENT" ]; then
  APP_CWD="$CURRENT" PORT="$PORT" pm2 restart "$NAME" --update-env
else
  if [ -n "$CWD" ]; then pm2 delete "$NAME"; fi
  APP_CWD="$CURRENT" PORT="$PORT" pm2 start "$CURRENT/ecosystem.config.cjs" --update-env
fi
pm2 save

# /up checks the app and its database (and applies any new migration).
healthy() {
  for _ in $(seq 1 20); do
    curl -sf -o /dev/null "http://127.0.0.1:$PORT/up" && return 0
    sleep 1
  done
  return 1
}

if ! healthy; then
  echo "ERROR: $NAME not answering on port $PORT after deploying $REL. Check: pm2 logs $NAME" >&2
  if [ -n "$PREV" ] && [ -d "$PREV" ] && [ "$PREV" != "$REL" ]; then
    echo "Rolling back to $PREV" >&2
    ln -sfn "$PREV" "$CURRENT"
    APP_CWD="$CURRENT" PORT="$PORT" pm2 restart "$NAME" --update-env
  elif [ "$CWD" = "$SITE" ]; then
    echo "Going back to the build in $SITE" >&2   # the first deploy with release folders
    pm2 delete "$NAME"
    APP_CWD="$SITE" PORT="$PORT" pm2 start "$SITE/ecosystem.config.cjs" --update-env
    pm2 save
  fi
  exit 1
fi

# The site folder's own build from before release folders: nothing runs from it now.
rm -rf "$SITE/node_modules" "$SITE/.next"

# Keep the newest $KEEP releases (never the live one).
ls -1d "$RELEASES"/*/ 2>/dev/null | sort | head -n -"$KEEP" | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$CURRENT")" ] || rm -rf "$old"
done

echo "Deployed: $NAME serving on port $PORT from $REL"
