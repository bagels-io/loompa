# Demo: city hall permits

Demo scenario for the hackathon and the screenshots. Context: YC's "AI for City Hall" request for startups (Winter 2027), which starts from permits and also covers 311, public records, licensing and inspections. Source: https://www.ycombinator.com/rfs#ai-for-city-hall

**Rule for every artefact here:** all data is synthetic. The city is fictional ("Example City"), applicant names are invented, addresses are made up, and no real permit records, staff or residents appear. Screenshots are captured from a recreated, scripted workstation session, not from a real city system.

## 1. The observed friction

A permit clerk ("Dana", fictional) spends most of a morning on the same loop for every residential permit application:

1. Open the application PDF/form and the site plan.
2. Check each required item against the city's checklist (site plan, setbacks, lot coverage, fees, signed owner form).
3. Look up the zoning district for the parcel and compare the numbers (front setback, lot coverage) against the district's rules sheet.
4. Type a correction letter listing what is missing or non-compliant, and email it back.
5. Log the outcome in the permit tracker.

Repeated for every application, and again when the applicant resubmits.

Screenshot storyboard (each frame is a scripted, synthetic recreation):

| # | Frame | What is visible |
|---|---|---|
| 1 | Application form | Fictional applicant, parcel ID, requested work |
| 2 | Site plan | Synthetic plan with dimensioned setbacks |
| 3 | Zoning rules sheet | District R-2, front setback 6.0 m, max coverage 40% |
| 4 | Checklist | Five required items, two ticked by hand |
| 5 | Correction letter | Typed by hand, same three sentences as the last ten letters |
| 6 | Permit tracker | Status column updated by hand |

## 2. What Lumpa would observe

Lumpa sees the frames above, with timestamps and active app names (e.g. "PDF viewer", "Spreadsheet", "Mail"). It keeps only short observations, for example:

- "Compared front setback from site plan to zoning sheet for parcel 14-022 (3 times in 4 min)."
- "Typed a correction email listing missing signed owner form; similar text in last 9 emails."
- "Repeated checklist review for residential permits, ~6 applications in 90 min."

These are the evidence on the idea card. Sample counts come from the scripted session, so the card says so.

## 3. The idea card (mock)

**Permit completeness and compliance checker**

- **What it does:** you paste or upload an application's fields and site-plan measurements. It checks them against the checklist and zoning rules and drafts the correction letter. Clerk reviews and sends.
- **Problem identified:** checklist and setback checks repeated for each application; correction letters typed from scratch.
- **Frequency and duration (illustrative, from the scripted session):** 6 applications/session, about 15 min of checking each.
- **Estimated time saved:** assumption: 10 min per application saved, 6 applications per session, 5 sessions/week. Formula: 5 × 6 × 10 × 4.33 / 60 ≈ 21.7 hours/month. Labelled as an assumption; the clerk corrects it.
- **Complexity:** low. Rules are a small table; checks are arithmetic and string matching. No external API.
- **Dependencies and limits:** the city's rules must be entered by a human; the tool does not read drawings reliably, so measurements are typed or read from the form fields. It does not approve permits.
- **Existing alternatives:** commercial permit-management suites (not checked for this demo).

## 4. The mock app: what gets built

A small web app (or a Lumpa-generated mini-app) with:

1. A rules table for two fictional districts (R-1, R-2) and a checklist of five items.
2. An input form: application fields plus measured front setback and lot coverage.
3. A result: pass/fail per check, with the rule and the measured value shown side by side.
4. A correction letter draft, generated from the failures only, which the user can edit before copying.

**Why this app:** it is deterministic and runs offline, which fits the brief's demo rules (no API auth, verifiable). It also shows the factory's validation step clearly.

### Acceptance checks (task-specific)

Known inputs and expected outputs, committed as test fixtures:

| Case | Input | Expected |
|---|---|---|
| A | R-2, front setback 5.5 m (min 6.0), coverage 35%, all five items | Fail: front setback. Letter lists setback only. |
| B | R-2, front setback 6.5 m, coverage 45% (max 40%), owner form missing | Fail: coverage, owner form. Letter lists both. |
| C | R-1, front setback 7.0 m, coverage 30%, all five items | Pass. No letter. |

Only claim the app works if A, B and C pass.

## 5. Privacy and safety for the demo

- Synthetic data only; the fictional city, applicants and parcels are not real.
- Generated letters are drafts for a human to send. The app never emails anyone.
- Screenshot content is treated as untrusted data when Lumpa reads it.
- Do not claim the city's rules are real, and do not claim compliance or permit decisions.

## 6. Open questions

- Which two frames to show live, and which to use as screenshots?
- Do we show the "Ideas" card alone, or the whole factory run from observation to My Apps?
- Who writes the scripted session (a teammate runs it on the Mac, using the mac/ app's capture later)?
