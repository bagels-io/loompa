# Demo scenario: the Kestrel Falls permit desk

One repetitive job, done on camera, that loompa should notice, propose an app for, build, test and hand
back, using every stage in [product-brief.md](product-brief.md). It fits the hackathon's **AI for
Local Governments** request.

Everything is made up: the City of Kestrel Falls, its code, parcels, applicants and addresses.

## The story

S. Ferreira is a permit clerk. Each building permit application gets a quick check before it is
accepted. For every application, the clerk:

1. opens it in **ePermits**, the city's permit portal;
2. copies the parcel number into the **Parcel Viewer** to find the zone and the lot area;
3. looks up that zone's limits in **Title 17**, the zoning code: maximum height and maximum lot
   coverage, plus the three drawings every application needs;
4. works out lot coverage (footprint ÷ lot area) in **Calculator**;
5. writes a short letter in **TextEdit** from a template, listing what to fix (or a one-line
   acceptance when everything passes);
6. clicks **Accept** in ePermits if everything passes, or **Reject** if it sent a correction letter.

Three systems, one sum and a nearly identical letter, every time. That's the friction loompa should
find.

## The demo world (`public/demo/kestrel-falls/`)

| File                  | What                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------- |
| `portal.html`         | ePermits: the intake queue and each application. `?week=2` shows the held-back one.    |
| `parcels.html`        | Parcel Viewer: search a parcel number, see its zone and lot area.                      |
| `code.html`           | Title 17: required drawings, and one table of height and lot coverage limits per zone. |
| `letter-template.txt` | The clerk's letter template and item wording, to open in TextEdit.                     |
| `data.js`             | All the data the pages show.                                                           |
| `viewer.js`           | Lets a tabbed viewer show the pages; does nothing when they're opened directly.        |

The loompa app serves them, so with it running (`npm run dev`) open:

- http://localhost:3000/demo/kestrel-falls/portal.html
- http://localhost:3000/demo/kestrel-falls/parcels.html
- http://localhost:3000/demo/kestrel-falls/code.html

On the deployed site they're at the same paths, and **public**: no sign-in, so loompa's server can read
them when they're given as sources while finalizing an idea (`src/proxy.ts`). Nothing in them is private,
and nothing in loompa links to them. Each page sets a window title such as
`ePermits · BP-26-0142 · 52 Quarry Street`, so the Mac app's window-title metadata is informative.

The answer key, [demo-answer-key.json](demo-answer-key.json), lists the right answer for every
application: each check, pass or fail, and the letter items. It is kept out of `public/` so it is
never served. Never show it on screen, and never give it to loompa's factory.

### The rules

| Zone                         | Max height | Max lot coverage |
| ---------------------------- | ---------- | ---------------- |
| R-1 Residential              | 9.0 m      | 40%              |
| C-1 Neighbourhood Commercial | 12.0 m     | 80%              |

Every application needs a site plan, floor plans and elevation drawings. A value exactly at a limit
passes.

### The applications

| Application | Batch         | Zone, lot   | Result                                                                  |
| ----------- | ------------- | ----------- | ----------------------------------------------------------------------- |
| BP-26-0141  | 1 (recorded)  | R-1, 620 m² | Accept: everything passes                                               |
| BP-26-0142  | 1 (recorded)  | C-1, 350 m² | Too tall: 13.5 m, limit 12.0 m                                          |
| BP-26-0143  | 1 (recorded)  | R-1, 540 m² | Coverage 42.6%, limit 40%; elevation drawings missing                   |
| BP-26-0157  | 2 (held back) | R-1, 410 m² | Too tall: 9.8 m, limit 9.0 m. Coverage is **exactly** 40% and must pass |

The three recorded applications cover every rule. The held-back one is never recorded: we use it at
the end to show the generated app works on an application loompa never saw, including a boundary
case.

## Recording script (stage 1: capture)

Set the Mac app to capture every 10 seconds. Close everything personal first. Have these open:
Chrome with the three pages in separate tabs (the addresses above), Calculator, and TextEdit with `letter-template.txt`.

For BP-26-0141, BP-26-0142 and BP-26-0143, in order, do the job by hand at a natural pace:

1. ePermits: click the application. Read it for a few seconds.
2. Copy the parcel number. Parcel Viewer: paste, search. Pause on the result.
3. Title 17: scroll to the height and lot coverage table. Pause so a capture lands on it.
4. Calculator: footprint ÷ lot area.
5. TextEdit: a new copy of the template; fill in the name, number and address, and type each item
   to fix, copying the wording from the bottom of the template. Save it as `BP-26-0142 letter.txt`
   and so on.
6. ePermits: Accept (BP-26-0141) or Reject (BP-26-0142, BP-26-0143).

About a minute and a half per application, so 4–5 minutes in all and roughly 25–30 captures before
duplicates are dropped. If live capture fails on the day, use this recording and say so.

## What each stage should produce

These are targets for each owner to aim at, not output to hardcode. loompa must reach them from the
screenshots.

### Stage 2: understanding (captures → observations → sessions)

Per screenshot (the existing `capture_analyses` row), for example:

- _Checking a permit application_ · ePermits · details: `BP-26-0142`, `52 Quarry Street`,
  `height 13.5 m`, `footprint 266 m²`.
- _Looking up parcel zoning_ · Parcel Viewer · `KF-308-021`, `C-1`, `350 m²`.
- _Reading zoning limits_ · Municipal Code · `C-1 max height 12.0 m`, `max lot coverage 80%`.
- _Calculating lot coverage_ · Calculator · `266 ÷ 350 = 0.76`.
- _Writing a correction letter_ · TextEdit · `BP-26-0142`, `Height is 13.5 m`.

Grouped into sessions: "Intake check of BP-26-0142 (52 Quarry Street): portal → parcel lookup →
zoning code → calculator → letter, 1 min 30 s", one per application.

The rules table has only two rows, so a screenshot description should capture it. Even so, the
factory should take the limits from the source screenshot of `code.html` (through the observations'
capture references) rather than from a summary.

### Stage 3: discovery (sessions → an idea card)

Spotted as a workflow: the same sequence across the same four apps, done three times, with
copy-paste between them and a templated letter at the end.

The idea card, roughly:

- **Permit checker.** Enter an application's height, footprint, parcel and attached drawings; it
  looks up the zone's limits, checks each one, and drafts the letter.
- **Evidence:** links to the 3 sessions and key screenshots (the parcel lookups, the limits table,
  the calculator, the letters).
- **Observed:** 3 applications in about 5 minutes, about 1½ minutes each, using 4 apps.
- **Estimate (label as assumptions, editable):** 20 applications a week, cut to about 20 seconds
  each, saves about 1¼ minutes each: 20 × 1.25 × 4.33 ÷ 60 ≈ **1.8 hours a month**. Confidence:
  medium on time per application (observed), low on weekly volume (assumed).
- **Complexity:** low. One small rules table, one form, one letter template, no logins or
  integrations.
- **Limits:** knows only the rules it saw on screen. It doesn't connect to ePermits, so the clerk
  still types the application details in.
- **Existing alternatives:** some permit systems have built-in rule checks; none was seen in use here.

The user approves it.

### Stage 4: factory (idea → spec → app)

The Factory screen shows each step as it really happens:

1. **Registry check:** no existing app covers permit checks.
2. **Spec and acceptance criteria**, built from the idea plus the source screenshots: the rules
   table as data (zones, max height, max coverage, required drawings), the parcels seen, the inputs,
   the letter wording, and "a value exactly at a limit passes".
3. **Test cases from what was observed.** The clerk's own work is the answer key: the application
   screens are the inputs, and the letters the clerk typed are the expected outputs. loompa should
   build its acceptance tests from those, not from the answer key.
4. **Generate** one self-contained HTML/JS app.
5. **Validate:** it loads in the sandbox without errors, the observed test cases pass, and a security
   scan finds no network calls, `eval` or storage outside the app (the theme's "code review &
   security" stage).
6. **Publish** to My Apps, or show honestly which check failed.

The app: a short form (parcel, height, footprint, drawings attached), the zone and lot area filled
in from the parcel, a pass/fail line for each rule, a drafted letter with a Copy button, and the
rules table visible and editable, because rules change.

### Stage 5: use and confirm

1. Open the Permit checker from My Apps.
2. Open ePermits with `?week=2`, the application loompa never saw.
3. Enter BP-26-0157 (parcel KF-221-030: R-1, 410 m²; height 9.8 m; footprint 164 m²; all three
   drawings). Expect height to fail and coverage, exactly 40%, to pass. A parcel loompa never saw
   means the app needs a zone and lot area field the clerk can fill in when the parcel isn't known.
4. Compare with the answer key, then mark the app as working. If anything is wrong, say so on stage
   and report it as a failed check rather than hiding it.

## Pitch hooks

- **Theme fit:** loompa takes over the stages before and after code (working out requirements, spec,
  testing, security checks), not just code generation, and the product it builds addresses AI for
  Local Governments.
- **The wow moment:** nobody asked for a permit checker, and nobody typed the rules in. loompa read
  them off the screen, learned the letter from the clerk's own letters, and tested the app on an
  application it had never seen.
