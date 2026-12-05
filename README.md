<p align="center">
  <img src="docs/logo.png" alt="lumpa app icon: an orange app window half-wrapped in gold foil" width="160">
</p>

<h1 align="center">lumpa</h1>

<p align="center"><strong>Software you didn't know you needed.</strong><br><em>Your work is the prompt.</em></p>

## What is it?

Lots of people use ChatGPT, but very few think to build their own software. It isn't that they can't: it's that they don't notice the chances. Who stops mid-task and thinks "a little app could do this for me"?

**lumpa notices for you.** It's a Mac app that, with your permission, looks at your screen every few minutes and learns how you work. When it spots something you do over and over (copying the same details between forms, typing the same email, checking the same numbers), it suggests a small app that would do it for you. It shows what it saw and roughly how much time the app would save. Say yes, and lumpa writes the app, tests it and adds it to your own app library.

You never write a prompt or have an idea first. Over time you build up a set of apps made around the way you work.

**Example from our demo.** A city hall permit clerk checks every building application against the same checklist and zoning rules, then types the same correction letter each time. lumpa sees the pattern and offers a "permit checker" that runs the checks and drafts the letter. The clerk approves it, and lumpa builds it, checks it works and adds it to their app library. (All demo data is made up: fictional city, applicants and addresses.)

**Privacy.** Screenshots happen only after you allow them, and you can pause any time. You can delete your data at any time. The apps lumpa builds are meant to run in a sandbox, without access to your files or accounts. This is a hackathon prototype, not a finished security product.

*Named after the small, tireless workers in Willy Wonka's factory: a team quietly making things for you.*

---

## For developers

The full product brief is in [docs/product-brief.md](docs/product-brief.md).

### Parts

| Path      | What                                                                                  | Who runs it                |
| --------- | ------------------------------------------------------------------------------------- | -------------------------- |
| `web/`    | Web app: Next.js, SQLite, shadcn/ui. Deployed to bagels-prod on push to `main`.       | Everyone                   |
| `mac/`    | macOS desktop app (Electron): capture, observation, the menu bar and the app library.  | Local macOS dev            |
| `shared/` | Data contracts (capture, observation, opportunity, generated app) used by both.       | Everyone                   |
| `docs/`   | Product brief and other notes.                                                        | Everyone                   |

### Web app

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

### Going live

Production runs from the repo root as the site folder; `deploy.sh` builds and starts `web/`.

1. Add `sites/<domain>.yml` in `bagels-io/infra` (`deploy: deploy.sh`, `app: { port, pm2: loompa }`,
   `gate: sso` or `none`), and set the same port in `web/ecosystem.config.cjs` / `web/deploy.sh`.
2. In the site folder's `.env` (repo root, not committed): `APP_URL`, and `GATE=sso` plus `BAGELS_GATE_RESOLVE=127.0.0.1` for a
   private app. The database is `data/` in the site folder.
3. Push to the deploy branch.

Stack and the reasons for it: ~/code/switchboard/docs/STACK.md.
