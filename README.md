# loompa

Work is the prompt.

Personal software factory: a desktop app watches how you work, proposes small apps that would help, and builds them once you approve. The full brief is in [docs/product-brief.md](docs/product-brief.md).

## Parts

| Path      | What                                                                                  | Who runs it                |
| --------- | ------------------------------------------------------------------------------------- | -------------------------- |
| `web/`    | Web app: Next.js, SQLite, shadcn/ui. Deployed to bagels-prod on push to `main`.       | Everyone                   |
| `mac/`    | macOS desktop app (Electron): capture, observation, the menu bar and the app library.  | Local macOS dev            |
| `shared/` | Data contracts (capture, observation, opportunity, generated app) used by both.       | Everyone                   |
| `docs/`   | Product brief and other notes.                                                        | Everyone                   |

## Web app

```sh
cd web
npm install
npm run dev -- -p 3292        # http://bagels-dev:3292
npm run check                     # lint, typecheck, unit tests
npm run build && npm run test:e2e # Playwright at phone and desktop widths
```

| Path (in `web/`)                                      | What                                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `src/app/`                                            | Pages and API routes (Next.js App Router). `up/` is the health check deploy.sh uses.       |
| `src/components/ui/`                                  | shadcn/ui components, copied in. Add more: `npx shadcn@latest add <name>`.                 |
| `src/server/db.ts`                                    | SQLite (node:sqlite): `all`, `get`, `run`, plain SQL.                                      |
| `migrations/`                                         | Numbered SQL files, applied in order on first use; `PRAGMA user_version` records the last. |
| `src/server/env.ts`                                   | Environment variables, checked with Zod. The list is in `.env.example`.                    |
| `src/proxy.ts`, `src/server/gate.ts`                  | Optional bagels.io SSO login (`GATE=sso`); `src/server/user.ts` says who is signed in.     |
| `src/server/notes.ts`, `src/components/note-form.tsx` | The example feature on the starter page. Replace it.                                       |
| `tests/unit/`, `tests/e2e/`                           | Vitest and Playwright.                                                                     |
| `deploy.sh`, `ecosystem.config.cjs`                   | Production: deploy.bagels.io runs deploy.sh on push; PM2 runs the app from `web/`.         |

## Going live

Production runs from the repo root as the site folder; `deploy.sh` builds and starts `web/`.

1. Add `sites/<domain>.yml` in `bagels-io/infra` (`deploy: deploy.sh`, `app: { port, pm2: loompa }`,
   `gate: sso` or `none`), and set the same port in `web/ecosystem.config.cjs` / `web/deploy.sh`.
2. In the site folder's `.env` (repo root, not committed): `APP_URL`, and `GATE=sso` plus `BAGELS_GATE_RESOLVE=127.0.0.1` for a
   private app. The database is `data/` in the site folder.
3. Push to the deploy branch.

Stack and the reasons for it: ~/code/switchboard/docs/STACK.md.
