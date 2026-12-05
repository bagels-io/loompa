<p align="center">
  <img src="docs/logo.png" alt="loompa app icon: a document with a table and chart, half-wrapped in gold foil" width="160">
</p>

<h1 align="center">loompa</h1>

<p align="center"><strong>Your work is the prompt.</strong><br>loompa watches how you work and builds the little apps that make it easier.</p>

## What is it?

Lots of people use ChatGPT, but very few think to build their own software. It isn't that they can't: it's that they don't notice the chances. Who stops mid-task and thinks "a little app could do this for me"?

**loompa notices for you.** It's a Mac app that, with your permission, looks at your screen every few minutes and learns how you work. When it spots something you do over and over (copying the same details between forms, typing the same email, checking the same numbers), it suggests a small app that would do it for you. It shows what it saw and roughly how much time the app would save. Say yes, and loompa writes the app, tests it and adds it to your own app library.

You never write a prompt or have an idea first. Over time you build up a set of apps made around the way you work.

**Example from our demo.** A city hall permit clerk checks every building application against the same checklist and zoning rules, then types the same correction letter each time. loompa sees the pattern and offers a "permit checker" that runs the checks and drafts the letter. The clerk approves it, and loompa builds it, checks it works and adds it to their app library. (All demo data is made up: fictional city, applicants and addresses.)

**Privacy.** Screenshots happen only after you allow them, and you can pause any time. You can delete your data at any time. The apps loompa builds are meant to run in a sandbox, without access to your files or accounts. This is a hackathon prototype, not a finished security product.

_Named after the small, tireless workers in Willy Wonka's factory: a team quietly making things for you._

---

## For developers

The full product brief (concept, flow, data contracts, privacy rules, scope, demo plan) is in [docs/product-brief.md](docs/product-brief.md). Read it before you start.

### Run it

```sh
npm install
npm run dev -- -p 3292        # http://bagels-dev:3292
npm run check                     # lint, typecheck, unit tests
npm run build && npm run test:e2e # Playwright at phone and desktop widths
```

### What is where

| Path                                                  | What                                                                                                                                     |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                            | Pages and API routes (Next.js App Router). `up/` is the health check deploy.sh uses.                                                     |
| `src/components/ui/`                                  | shadcn/ui components, copied in. Add more: `npx shadcn@latest add <name>`.                                                               |
| `src/server/db.ts`                                    | SQLite (node:sqlite): `all`, `get`, `run`, plain SQL.                                                                                    |
| `migrations/`                                         | Numbered SQL files, applied in order on first use; `PRAGMA user_version` records the last.                                               |
| `src/server/env.ts`                                   | Environment variables, checked with Zod. The list is in `.env.example`.                                                                  |
| `src/proxy.ts`, `src/server/gate.ts`                  | Optional bagels.io SSO login (`GATE=sso`); `src/server/user.ts` says who is signed in.                                                   |
| `src/server/notes.ts`, `src/components/note-form.tsx` | The example feature on the starter page. Replace it.                                                                                     |
| `mac/`                                                | The Mac menu-bar app that sends screenshots (Swift; see `mac/README.md`).                                                                |
| `src/server/devices.ts`, `src/server/captures.ts`     | Device tokens and screenshot storage (`DATA_DIR/captures`); routes in `src/app/api/`.                                                    |
| `public/demo/kestrel-falls/`, `docs/demo-scenario.md` | The demo: a made-up city permit desk to record (served at `/demo/kestrel-falls/portal.html`), and what each loompa stage should produce. |
| `tests/unit/`, `tests/e2e/`                           | Vitest and Playwright.                                                                                                                   |
| `deploy.sh`, `ecosystem.config.cjs`                   | Production: deploy.bagels.io runs deploy.sh on push; PM2 runs the app.                                                                   |

### Going live

1. Add `sites/<domain>.yml` in `bagels-io/infra` (`deploy: deploy.sh`, `app: { port, pm2: loompa }`,
   `gate: sso` or `none`), and set the same port in `ecosystem.config.cjs` / `deploy.sh`.
2. In the site folder's `.env`: `APP_URL`, and `GATE=sso` plus `BAGELS_GATE_RESOLVE=127.0.0.1` for a
   private app.
3. Push to the deploy branch.

Stack and the reasons for it: ~/code/switchboard/docs/STACK.md.
