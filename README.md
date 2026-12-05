<p align="center">
  <img src="docs/logo.png" alt="loompa app icon: a document with a table and chart, half-wrapped in gold foil" width="140">
</p>

<h1 align="center">loompa</h1>

<p align="center">
  <strong>Your work is the prompt.</strong><br>
  If you can do it twice, loompa can build it once.
</p>

<p align="center">
  <a href="https://loompa.bagels.io">Website</a> ·
  <a href="https://github.com/bagels-io/loompa/releases/latest/download/Loompa.zip">Download for Mac</a> ·
  <a href="https://loompa.bagels.io/team">Team</a>
</p>

---

## The idea in 30 seconds

Everyone has tasks they repeat all day: copying the same details between systems, checking the same rules, typing the same email. A small app could take most of them over, but nobody stops mid-task to think "I should build software for this".

**loompa notices for you.** It watches how you work (with your permission), spots the repetitive parts and suggests a small app for each one. Say yes, and loompa builds it, tests it and adds it to your own app library.

You never write a prompt. You never even need the idea. Your work is the prompt.

## How it works

| | Step | What happens |
|---|---|---|
| 👀 | **Watch** | A Mac menu-bar app takes a screenshot every few minutes while you work. You can pause it any time. |
| 🧠 | **Understand** | AI describes each screenshot: what you're doing, in which app, and whether it looks like manual, repetitive work. Screens showing passwords or private details are flagged and blurred, with the reason shown. |
| 💡 | **Suggest** | When the same kind of work shows up again and again, loompa proposes an app: a name, what it does, the screenshots that led to it, and grades for impact, effort, confidence and risk. Each idea comes with a short product spec. |
| 🏭 | **Build** | Approve an idea and loompa's "factory" writes the spec's checks, builds a small self-contained app, and tests it against those checks. |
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

## What's working today

| | |
|---|---|
| ✅ **Mac app** | Native menu-bar app. Takes screenshots, pauses when you're away, sends them securely. [Released](https://github.com/bagels-io/loompa/releases/latest). |
| ✅ **Activity timeline** | The web app shows every screenshot, with the time and an AI description of the work being done. Delete one or many. Live at [loompa.bagels.io](https://loompa.bagels.io). |
| ✅ **AI screen reading** | Each screenshot is described for about a third of a cent. |
| 🚧 **Ideas** | Graded idea cards with a product spec for each. Built and tested; not live yet. |
| 🚧 **Factory and app library** | The factory is [softFac](https://github.com/HrxSrv/softFac). It takes an approved spec through six stages (intake, triage, planning, building, review, done), which the Ideas tab shows live, and hands back a tested app that appears on the Apps tab, where it can also save its own data. Tested end to end on a laptop; not live yet, and Approve is not connected to it until the Ideas work lands. See [docs/factory.md](docs/factory.md). |

## Under the hood

loompa is two apps that talk to each other: a native Mac app and a web app.

- **Mac app:** written in Swift. It captures every display, notes the front app and window title, skips the lock screen and idle time, and queues uploads when offline.
- **Web app:** receives the screenshots and keeps each person's data private to them. AI reads every screenshot and returns structured descriptions, and a second AI step turns patterns across many screenshots into graded ideas and specs.
- **Factory:** a separate program ([softFac](https://github.com/HrxSrv/softFac)) that runs wherever a coding agent is signed in. It asks loompa for the next approved spec, writes the checks before any code, builds the app, has testers who cannot see the code run every check in a browser, has a second agent review the code, and publishes only if nothing fails. It hands back one HTML file and a page showing every check with its screenshot.
- **Safety:**
  - Text on screen is treated as data, never as instructions, so a screenshot can't steer the AI.
  - Sensitive screens (passwords, card numbers, private messages, health records) are flagged with a reason, blurred in the timeline, and kept out of idea-finding.
  - An idea needs at least two real screenshots behind it, or it's dropped.
- **Quality:** automated tests run on every change, on phone and desktop sizes, and every merge deploys automatically.

## Privacy

Screenshots are taken only after you allow them, and you can pause or disconnect at any time. You can delete any screenshot, or many at once. In this prototype everyone on the team link shares one timeline; per-person sign-in is built in but switched off for the demo. The apps loompa builds are shown in a frame inside loompa and have no access to your files. In this prototype that frame is not sandboxed, so that an app can save its own data in loompa; the factory's sandboxed mode is switched off for the demo. This is a hackathon prototype, not a finished security product.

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
