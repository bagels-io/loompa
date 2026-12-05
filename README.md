<p align="center">
  <img src="docs/logo.png" alt="loompa app icon: a document with a table and chart, half-wrapped in gold foil" width="140">
</p>

<h1 align="center">loompa</h1>

<p align="center">
  <strong>See how the work really gets done.</strong>
</p>

<p align="center">
  <a href="https://loompa.bagels.io">Website</a> ·
  <a href="https://loompa.bagels.io/pitch.mp4">The 90-second pitch</a> ·
  <a href="https://github.com/bagels-io/loompa/releases/latest/download/Loompa.zip">Download for Mac</a> ·
  <a href="https://loompa.bagels.io/#team">Team</a>
</p>

---

## The idea in 30 seconds

Organisations rarely see how their people actually spend their time. Requirements start with interviews and user research: slow, a sample, from memory, and about the problem people *think* they have. Meanwhile staff copy the same details between systems, check the same rules and type the same letter all day.

**loompa shows what the work really is.** With consent, it watches the work as it happens (sensitive screens are left out), groups it into repeated patterns with the evidence, how often and how long, and proposes the small app each pattern points to, with its time saved and confidence. Approve one, confirm a few pre-filled answers, and loompa writes the spec from the team's own rules and its factory builds, tests and ships the app.

Requirements from what people do, not what they say: user research that runs itself.

## How it works

| | Step | What happens |
|---|---|---|
| 👀 | **Watch** | A Mac menu-bar app takes a screenshot every few minutes while you work. You can pause it any time. |
| 🧠 | **Understand** | AI describes each screenshot: what you're doing, in which app, and whether it looks like manual, repetitive work. Screens showing passwords or private details are flagged and blurred, with the reason shown. |
| 💡 | **Suggest** | When the same kind of work shows up again and again, loompa proposes an app: a name, what it does, the screenshots that led to it, the time it could save, and grades for impact (chocolate bars), effort (Oompa-Loompas) and confidence. |
| 📝 | **Finalize** | Pick an idea and loompa asks only what the screenshots couldn't show (the exact rules, the wording of a letter, a past case to check against), with answers pre-filled from what it saw. Then it writes the spec. |
| 🏭 | **Build** | loompa's "factory" turns the spec into checks before any code, builds a small self-contained app, and tests it against every check. You can watch each stage on the Ideas tab. |
| 📱 | **Use** | Working apps go into your library, ready to use. If a build fails its checks, loompa says so plainly. |

## A real example: the permit desk

Our demo follows a permit clerk at the (fictional) City of Kestrel Falls. For every building application, the clerk:

1. opens it in the city's permit portal,
2. looks up the parcel's zone and lot area in another system,
3. checks the zoning code's limits,
4. works out the lot coverage on a calculator,
5. types the same letter listing what to fix,
6. and marks the application as reviewed.

That's three systems, one sum and a nearly identical letter, every single time. loompa sees the pattern and offers a **permit checker**: enter the application, and it runs the checks and drafts the letter. The clerk reviews it and sends it.

This is the kind of work behind YC's [AI for City Hall](https://www.ycombinator.com/rfs#ai-for-city-hall) request: public servants spending hours on manual steps that software could do. (Everything in the demo is made up: the city, applicants, parcels and addresses.)

## See it in action

These are from the live site, after our team role-played a day at the permit desk.

**Activity:** every screenshot, described by AI, with the repetitive work marked.

<img src="docs/screenshots/activity.png" alt="The Activity tab: screenshots of the permit portal and the zoning code, each with an AI description such as 'Reviewing a permit application', the details read from it, and tags like admin, research and Repetitive" width="800">

<table>
  <tr>
    <td width="50%" valign="top"><b>Ideas and the factory:</b> each suggested app with its grades (chocolate bars for impact, Oompa-Loompas for effort, eyes for confidence) and the screenshots behind it; beside them, the factory building one live, check by check.<br><br><img src="docs/screenshots/ideas.png" alt="The Ideas tab: Copy Diff Checker and Permit Intake Card, each graded for impact, effort and confidence, and the Factory panel building 'Permit app · factory on OpenAI' with its stages, checks and the testers at work"></td>
    <td width="50%" valign="top"><b>Apps:</b> the apps loompa has built, ready to open, each saying which models built and tested it.<br><br><img src="docs/screenshots/apps.png" alt="The Apps tab: Permit Intake Card · OpenAI fast (built and tested by OpenAI GPT-5.4), Permit app (built by hand) and Permit Intake Card · Fast (built by Claude Opus 5.5, tested by Claude Sonnet 5.5)"></td>
  </tr>
</table>

**An app the factory built:** the permit intake card, checking the spec's worked example (BP-26-0142): the address and parcel match, every attachment is there, the height is over the zone's limit and the lot coverage is within it.

<img src="docs/screenshots/app.png" alt="The Permit Intake Card's check results: site address Match, parcel number Match, attachments None missing, height Does not comply (13.5 m vs 12.0 m max), lot coverage Complies (76.0% vs 80% max)" width="440">

## What's working today

| | |
|---|---|
| ✅ **Mac app** | Native menu-bar app. Takes screenshots, pauses when you're away, sends them securely. [Released](https://github.com/bagels-io/loompa/releases/latest). |
| ✅ **Activity timeline** | The web app shows every screenshot, with the time and an AI description of the work being done. Delete one or many. Live at [loompa.bagels.io](https://loompa.bagels.io). |
| ✅ **AI screen reading** | Each screenshot is described for about a third of a cent. |
| ✅ **Ideas** | "Look for ideas" reads the week's screenshots and proposes graded app ideas, each with the evidence and the time it could save. Live. |
| ✅ **Finalize** | A few questions, pre-filled from the screenshots, then a spec the factory can build from. Live. |
| ✅ **Factory and app library** | The factory is in [`factory/`](factory/). It takes a spec through six stages (intake, triage, planning, building, review, done), which the Ideas tab shows live, and hands back a tested app that appears on the Apps tab, where it can also save its own data. It runs on Claude Code or OpenAI Codex, and each app says which models built and tested it. On the permit example, Claude built an app that passed 20 of 20 checks in 13 minutes, and OpenAI one that passed 19 of 19 after its review fixes. Still a prototype: see [docs/factory.md](docs/factory.md). |

## Under the hood

loompa is two apps that talk to each other: a native Mac app and a web app.

- **Mac app:** written in Swift. It captures every display, notes the front app and window title, skips the lock screen and idle time, and queues uploads when offline.
- **Web app:** receives the screenshots and keeps each person's data private to them. AI reads every screenshot and returns structured descriptions; a second AI step turns patterns across many screenshots into graded ideas, and a third turns a chosen idea and your answers into a spec. Each step's OpenAI model can be set separately, so the slow ones can be swapped for faster ones.
- **Factory:** a separate program in [`factory/`](factory/) that runs wherever a coding agent (Claude Code or OpenAI Codex) is signed in. It asks loompa for the next approved spec, writes the checks before any code, builds the app, has testers who cannot see the code run every check in a browser, has a second agent review the code, and publishes only if nothing fails. It hands back one HTML file and a page showing every check with its screenshot.
- **Safety:**
  - Text on screen is treated as data, never as instructions, so a screenshot can't steer the AI.
  - Sensitive screens (passwords, card numbers, private messages, health records) are flagged with a reason, blurred in the timeline, and kept out of idea-finding.
  - An idea needs at least two real screenshots behind it, or it's dropped.
- **Quality:** automated tests run on every change, on phone and desktop sizes, and every merge deploys automatically.

## Privacy

Screenshots are taken only after you allow them, and you can pause or disconnect at any time. You can delete any screenshot, or many at once. There are no accounts: it's a demo, so anyone can look at the one shared timeline, and only people with the team link can change it. The apps loompa builds are shown in a frame inside loompa and have no access to your files. In this prototype that frame is not sandboxed, so that an app can save its own data in loompa; the factory's sandboxed mode is switched off for the demo. This is a hackathon prototype, not a finished security product.

## The team

<table>
  <tr>
    <td align="center"><img src="public/team/keith-mander.webp" width="110" alt="Keith Mander"><br><b>Keith Mander</b><br><a href="https://github.com/kmander">@kmander</a></td>
    <td align="center"><img src="public/team/ryan-kaminsky.webp" width="110" alt="Ryan Kaminsky"><br><b>Ryan Kaminsky</b><br><a href="https://github.com/ryankaminsky">@ryankaminsky</a></td>
    <td align="center"><img src="public/team/vishal-keshari.webp" width="110" alt="Vishal Keshari"><br><b>Vishal Keshari</b><br><a href="https://github.com/kesharibhai84">@kesharibhai84</a></td>
    <td align="center"><img src="public/team/harshit-srivastava.webp" width="110" alt="Harshit Srivastava"><br><b>Harshit Srivastava</b><br><a href="https://github.com/HrxSrv">@HrxSrv</a></td>
  </tr>
</table>

_Why "loompa"? Willy Wonka's factory is run by small, tireless workers who quietly make wonderful things. loompa is a team like that, building software for you while you work._

---

**Developers:** see [docs/DEVELOPING.md](docs/DEVELOPING.md) to run it, and [docs/product-brief.md](docs/product-brief.md) for the full brief.
