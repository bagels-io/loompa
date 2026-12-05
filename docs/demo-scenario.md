# Demo scenario: the Kestrel Falls permit desk

One repetitive job, done on camera, that lumpa should notice, propose an app for, build, test and hand
back, using every stage in [product-brief.md](product-brief.md). It fits the hackathon's **AI for
Local Governments** request.

Everything is made up: the City of Kestrel Falls, its code, parcels, applicants and addresses.

## The story

S. Ferreira is a permit clerk. Each building permit application has to be checked at intake before it
goes to plan review. For every application, the clerk:

1. opens it in **ePermits**, the city's permit portal;
2. copies the parcel number into the **Parcel Viewer** to find the zoning district, lot area and any
   overlay (Historic District, Flood Zone);
3. opens **Title 17** of the municipal code and finds that district's limits: permitted uses, height,
   setbacks, lot coverage and parking, plus the documents every application needs;
4. works out lot coverage and required parking in **Calculator**;
5. compares each number by hand;
6. types a correction letter in **TextEdit** from a template, filling in each failing item with its
   section number (or a short acceptance note when everything passes);
7. records the decision in ePermits.

That's three systems, two calculations and a letter that's nearly the same every time, repeated for
every application. That's the friction lumpa should find.

## The demo world (`demo/kestrel-falls/`)

| File                  | What                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------- |
| `portal.html`         | ePermits: intake queue and application details. `?week=2` shows the held-back applications. |
| `parcels.html`        | Parcel Viewer: search a parcel number, see lot area, zone and overlays.                     |
| `code.html`           | Title 17: permitted uses, dimensional standards, parking, required documents, overlays.     |
| `letter-template.txt` | The clerk's letter template and item wording, to open in TextEdit.                          |
| `data.js`             | All the data the pages show.                                                                |
| `expected.json`       | The right answer for every application: each check, pass or fail, and the letter items.     |

Open the pages straight from disk in Chrome or Safari (no server). Each page sets a window title such
as `ePermits · BP-26-0142 · 7 Ferry Road`, so the Mac app's window-title metadata is informative.
`expected.json` is our answer key: never show it on screen, and never give it to lumpa's factory.

### The applications

| Application | Batch         | Zone          | Result                                                                                                                 |
| ----------- | ------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| BP-26-0141  | 1 (recorded)  | R-1           | Accept: everything passes                                                                                              |
| BP-26-0142  | 1 (recorded)  | R-2, Historic | Height 11.2 > 10.5; side setback 1.0 < 1.2; missing HD-1 form                                                          |
| BP-26-0143  | 1 (recorded)  | C-1, Flood    | Rear setback 2.4 < 3.0; parking 5 < 7 (266 m² ÷ 40, rounded up)                                                        |
| BP-26-0144  | 1 (recorded)  | R-1           | Use not permitted; front setback 4.8 < 6.0; coverage 42.6% > 40%; missing elevations                                   |
| BP-26-0157  | 2 (held back) | MU-2          | Parking 10 < 12 (6 units + 300 m² ÷ 50)                                                                                |
| BP-26-0158  | 2 (held back) | R-2, Flood    | Rear setback 5.5 < 6.0; missing flood certificate. Front, side and coverage sit **exactly** on the limit and must pass |

Batch 1 covers every rule at least once. Batch 2 is never recorded: we use it at the end to show the
generated app works on applications lumpa never saw, including the boundary cases.

## Recording script (stage 1: capture)

Set the Mac app to capture every 10 seconds. Close everything personal first. Have these open:
Chrome with the three pages in separate tabs, Calculator, and TextEdit with `letter-template.txt`.

For each of BP-26-0141 to BP-26-0144, in order, do the job by hand at a natural pace:

1. ePermits: click the application. Read it for a few seconds.
2. Copy the parcel number. Parcel Viewer: paste, search. Pause on the result.
3. Title 17: scroll to the uses table, then the dimensional standards row for that zone, then
   parking. Pause on each so a capture lands on it.
4. Calculator: footprint ÷ lot area (and the parking sum if there is one).
5. TextEdit: a new copy of the template; fill in the header and type each failing item, copying the
   wording from the bottom of the template. Save it as `BP-26-0142 letter.txt` and so on.
6. ePermits: pick the decision, Record decision.

About 2–3 minutes per application, so 10–12 minutes in all and roughly 60–70 captures before
duplicates are dropped. If live capture fails on the day, use this recording and say so.

## What each stage should produce

These are targets for each owner to aim at, not output to hardcode. lumpa must reach them from the
screenshots.

### Stage 2: understanding (captures → observations → sessions)

Per screenshot (the existing `capture_analyses` row), for example:

- _Checking a permit application_ · ePermits · details: `BP-26-0142`, `7 Ferry Road`, `Duplex`,
  `height 11.2 m`, `side setback 1.0 m`.
- _Looking up parcel zoning_ · Parcel Viewer · `KF-215-003`, `R-2`, `480 m²`, `Historic District`.
- _Reading zoning standards_ · Municipal Code · `§17.20.030`, `R-2 max height 10.5 m`.
- _Calculating lot coverage_ · Calculator · `228 ÷ 480 = 0.475`.
- _Writing a correction letter_ · TextEdit · `BP-26-0142`, `Building height`, `HD-1 form`.

Grouped into sessions: "Intake check of BP-26-0142 (7 Ferry Road): portal → parcel lookup → zoning
code → calculator → letter, 2 min 40 s", one per application.

Note: the analysis keeps at most five details per screenshot, which won't hold a whole rules table.
The factory needs the actual limits, so it should go back to the source screenshots of `code.html`
(through the observations' capture references) rather than relying on the summaries.

### Stage 3: discovery (sessions → an idea card)

Spotted as a workflow: the same 6-step sequence across the same 4 apps, done 4 times, with
copy-paste between them and a templated letter at the end.

The idea card, roughly:

- **Permit intake checker.** Enter or paste an application's details; it looks up the zone's rules,
  checks every limit and required document, and drafts the correction letter.
- **Evidence:** links to the 4 sessions and key screenshots (parcel lookups, the code table,
  calculator, the letters).
- **Observed:** 4 applications in about 11 minutes, about 2¾ minutes each, using 4 apps.
- **Estimate (label as assumptions, editable):** 20 applications a week, cut to about 30 seconds
  each, saves about 2¼ minutes each: 20 × 2.25 × 4.33 ÷ 60 ≈ **3.2 hours a month**. Confidence:
  medium on time per application (observed), low on weekly volume (assumed).
- **Complexity:** low to medium. One rules table, one form, one letter template, no logins or
  integrations.
- **Limits:** knows only the rules it saw on screen, and they need checking against the full code.
  It doesn't connect to ePermits, so the clerk still copies the application details in.
- **Existing alternatives:** some permit systems have built-in rule checks; none was seen in use here.

The user approves it.

### Stage 4: factory (idea → spec → app)

The Factory screen shows each step as it really happens:

1. **Registry check:** no existing app covers permit intake checks.
2. **Spec and acceptance criteria**, built from the idea plus the source screenshots. It should
   include the rules table as data (districts, uses, limits, parking rates, required and overlay
   documents), the inputs, the order of checks, the letter wording, and criteria like "a value
   exactly at a limit passes" and "parking rounds up".
3. **Test cases from what was observed.** The clerk's own work is the answer key: the application
   screens are the inputs, and the letters the clerk typed are the expected outputs. lumpa should
   build its acceptance tests from those, not from `expected.json`.
4. **Generate** one self-contained HTML/JS app.
5. **Validate:** it loads in the sandbox without errors, the observed test cases pass, and a security
   scan finds no network calls, `eval` or storage outside the app (the theme's "code review &
   security" stage).
6. **Publish** to My Apps, or show honestly which check failed.

The app: a form for the application fields, a zone picker (or a parcel field with the observed
parcels), a pass/fail table with the limit and section for each rule, a drafted letter with a Copy
button, and the rules table visible and editable, because rules change.

### Stage 5: use and confirm

1. Open the Permit intake checker from My Apps.
2. Open ePermits with `?week=2`, the applications lumpa never saw.
3. Enter BP-26-0158 (R-2, Flood Zone, 410 m²). Expect rear setback and flood certificate to fail, and
   front setback, side setback and coverage (all exactly on the limit) to pass.
4. Enter BP-26-0157 (MU-2). Expect only parking to fail: 10 proposed, 12 required.
5. Compare with `expected.json`, then mark the app as working. If any line is wrong, say so on
   stage and report it as a failed check rather than hiding it.

## Pitch hooks

- **Theme fit:** lumpa takes over the stages before and after code (requirements discovery, spec,
  testing, security checks), not just code generation, and the product it builds addresses AI for
  Local Governments.
- **The wow moment:** nobody asked for a permit checker, and nobody typed the rules in. lumpa read
  them off the screen, learned the letter format from the clerk's own letters, and tested the app on
  applications it had never seen.
