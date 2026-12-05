# Developing loompa

The full product brief (concept, flow, data contracts, privacy rules, scope, demo plan) is in [docs/product-brief.md](docs/product-brief.md). Read it before you start.

## Run it

```sh
npm install
npm run dev -- -p 3292        # http://bagels-dev:3292
npm run check                     # lint, typecheck, unit tests
npm run build && npm run test:e2e # Playwright at phone and desktop widths
```

## What is where

| Path                                                  | What                                                                                                                                     |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                            | Pages and API routes (Next.js App Router). `up/` is the health check deploy.sh uses.                                                     |
| `src/components/ui/`                                  | shadcn/ui components, copied in. Add more: `npx shadcn@latest add <name>`.                                                               |
| `src/server/db.ts`                                    | SQLite (node:sqlite): `all`, `get`, `run`, plain SQL.                                                                                    |
| `migrations/`                                         | Numbered SQL files, applied in order on first use; `PRAGMA user_version` records the last.                                               |
| `src/server/env.ts`                                   | Environment variables, checked with Zod. The list is in `.env.example`.                                                                  |
| `src/proxy.ts`, `src/server/gate.ts`                  | Optional bagels.io SSO login (`GATE=sso`); `src/server/user.ts` says who is signed in.                                                   |
| `src/server/analysis.ts`                              | AI descriptions of each screenshot (OpenAI). Off without `OPENAI_API_KEY`.                                                               |
| `mac/`                                                | The Mac menu-bar app that sends screenshots (Swift; see `mac/README.md`).                                                                |
| `src/server/devices.ts`, `src/server/captures.ts`     | Device tokens and screenshot storage (`DATA_DIR/captures`); routes in `src/app/api/`.                                                    |
| `public/demo/kestrel-falls/`, `docs/demo-scenario.md` | The demo: a made-up city permit desk to record (served at `/demo/kestrel-falls/portal.html`), and what each loompa stage should produce. |
| `tests/unit/`, `tests/e2e/`                           | Vitest and Playwright.                                                                                                                   |
| `deploy.sh`, `ecosystem.config.cjs`                   | Production: deploy.bagels.io runs deploy.sh on push; PM2 runs the app.                                                                   |

## Going live

1. Add `sites/<domain>.yml` in `bagels-io/infra` (`deploy: deploy.sh`, `app: { port, pm2: loompa }`,
   `gate: sso` or `none`), and set the same port in `ecosystem.config.cjs` / `deploy.sh`.
2. In the site folder's `.env`: `APP_URL`, and `GATE=sso` plus `BAGELS_GATE_RESOLVE=127.0.0.1` for a
   private app.
3. Push to the deploy branch.

Stack and the reasons for it: ~/code/switchboard/docs/STACK.md.
