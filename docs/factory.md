# The factory hand-off

loompa does not build apps itself. An approved idea becomes a **build**, and the software factory
(in [`factory/`](../factory/), its own Node project) does the rest: it asks loompa for the next build, reports each
stage while it works, and hands back the app. The factory makes every call, so it can run anywhere a coding
agent is signed in (a laptop, a server) without loompa having to reach it.

```
Ideas tab: Approve ──► builds row (queued)
                           │  GET  /api/factory/next                 the worker takes it (building)
                           │  POST /api/factory/jobs/<id>/status     six stages, live, in the Factory panel
                           │  POST /api/factory/jobs/<id>/result     the app + manifest (done), or why not (failed)
                           ▼  POST /api/factory/jobs/<id>/evidence   every check and its screenshot
Apps tab: a tile per app        ◄── GET /api/apps/<id>/art       its illustration
          the app, in a panel   ◄── GET /api/apps/<id>/widget    (or full screen at /app/apps/<id>)
          its saved data        ◄── GET | PUT | DELETE /api/apps/<id>/data/<key>
          its data sources      ◄── GET /api/apps/<id>/source?url=<address>
```

## Run it

1. Set `FACTORY_TOKEN` (see `.env.example`). The `/api/factory/*` routes are off without it.
2. On the machine that builds (Node 24, Chrome, Claude Code signed in), from this repository:

   ```sh
   cd factory && npm install
   bin/factory worker --url https://<this app> --token <FACTORY_TOKEN>
   ```

3. Queue a build. Until the Ideas tab does it, from a PRD by hand:

   ```sh
   curl -X POST https://<this app>/api/factory/queue -H "authorization: Bearer $FACTORY_TOKEN" \
     -H "content-type: application/json" \
     -d '{"name": "Permit checker", "blurb": "Checks a permit application.", "prd": "## Problem\n..."}'
   ```

   Add `"user_email"` to queue it for someone other than `local`.

4. Watch the Factory panel on the Ideas tab; the app appears on the Apps tab when it is done.

## Building something again

A build that failed, came back wrong, or was left "building" by a worker that died can be put back in the
queue. Its earlier result is dropped and the factory builds it again from the same PRD:

```sh
curl -X POST https://<this app>/api/factory/jobs/<build id>/requeue -H "authorization: Bearer $FACTORY_TOKEN"
```

## Connecting the Ideas tab

When an idea is approved, call `queueBuild` (`src/server/builds.ts`) with its name, one-line description and
PRD:

```ts
queueBuild(email, { idea_id: idea.id, name: idea.name, blurb: idea.blurb, prd: idea.prd });
```

The PRD is passed to the factory word for word, and every agent there reads it, so it decides the quality of
the app: exact rules with their numbers, exact wording of anything the app must show or write, and
acceptance checks with concrete inputs and the expected result (each becomes a check the app must pass).

## What comes back

- **The app** is one self-contained HTML file (about 200 to 300 KB), kept in `builds.widget_html` and served
  at `/api/apps/<id>/widget`. A tile on the Apps tab opens it in a panel (`AppLibrary`); `AppFrame` shows it
  in an iframe and fits the frame to the height the app reports. Keep that address shape: the app reaches its saved data at `data/<key>` next to it.
- **The illustration** (`builds.art_svg`): the picture on the app's tile. The factory draws it as its last
  step, as an SVG in loompa's design language (cream surface, paper cards, one gold-foil accent, no text). It
  is generated, so it is served at `/api/apps/<id>/art` and only ever used as an image.
- **The manifest** (`builds.manifest`, JSON): the name, check counts, how many of the PRD's acceptance checks
  pass, the code review's findings, and whether the app saves data.
- **The evidence page** (`builds.evidence_html`): every check, its screenshot and what the tester saw, with
  the plan and the review. Linked as "How it was checked".
- **A failure** is kept too: `status = failed` with the reason, shown in the Factory panel as it is.

## Data sources

A spec can list systems the app reads under `## Data sources` (Finalize finds them; see
`src/server/playbook.ts`). A path on loompa's own site (such as `/demo/...`) the app reads directly. Full addresses
on other sites are kept in `ideas.spec_sources` and copied to `app_sources` when the
idea is built. The app reads them with `readSource()` from the factory's `template-widget/src/source.ts`, which
calls `source?url=` next to its own address; `src/server/sources.ts` serves only addresses with the same origin
and path as a listed one (the query may differ), sends nothing of the person's (no cookies), follows no
redirects, and caps the answer at 5 MB and 15 s. While the factory tests the app, its own test server does the
same for the addresses in the spec's `## Data sources`.

## Saved data

A built app can keep JSON per user in `app_data`, through `/api/apps/<id>/data/<key>`. The app runs in an
iframe on loompa's own origin and is **not sandboxed** (a choice for the hackathon): its code runs with the
signed-in user's session. The factory can build sandboxed apps instead (`"lockdown": true` in `factory/factory.config.json`), which
cannot save data.
