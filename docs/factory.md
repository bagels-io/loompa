# The factory hand-off

loompa does not build apps itself. An approved idea becomes a **build**, and the software factory
([softFac](https://github.com/HrxSrv/softFac)) does the rest: it asks loompa for the next build, reports each
stage while it works, and hands back the app. The factory makes every call, so it can run anywhere a coding
agent is signed in (a laptop, a server) without loompa having to reach it.

```
Ideas tab: Approve ──► builds row (queued)
                           │  GET  /api/factory/next                 the worker takes it (building)
                           │  POST /api/factory/jobs/<id>/status     six stages, live, in the Factory panel
                           │  POST /api/factory/jobs/<id>/result     the app + manifest (done), or why not (failed)
                           ▼  POST /api/factory/jobs/<id>/evidence   every check and its screenshot
Apps tab: the app in an iframe  ◄── GET /api/apps/<id>/widget
          its saved data        ◄── GET | PUT | DELETE /api/apps/<id>/data/<key>
```

## Run it

1. Set `FACTORY_TOKEN` (see `.env.example`). The `/api/factory/*` routes are off without it.
2. On the machine that builds, in a checkout of softFac:

   ```sh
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
  at `/api/apps/<id>/widget`. `AppFrame` shows it in an iframe and fits the frame to the height the app
  reports. Keep that address shape: the app reaches its saved data at `data/<key>` next to it.
- **The manifest** (`builds.manifest`, JSON): the name, check counts, how many of the PRD's acceptance checks
  pass, the code review's findings, and whether the app saves data.
- **The evidence page** (`builds.evidence_html`): every check, its screenshot and what the tester saw, with
  the plan and the review. Linked as "How it was checked".
- **A failure** is kept too: `status = failed` with the reason, shown in the Factory panel as it is.

## Saved data

A built app can keep JSON per user in `app_data`, through `/api/apps/<id>/data/<key>`. The app runs in an
iframe on loompa's own origin and is **not sandboxed** (a choice for the hackathon): its code runs with the
signed-in user's session. softFac can build sandboxed apps instead (`"lockdown": true` in its config), which
cannot save data.
