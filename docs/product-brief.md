# 🍫 loompa

**Personal software factory**  
**Hackathon project brief · Six-hour build**

_“Want to change the world? There's nothing to it.”_ — Willy Wonka

## 1. Concept

Tons of people are using ChatGPT but haven't made the leap to building their own software. AI has lowered the technical barrier, but there's still an imagination gap: people don't necessarily recognise the opportunities for bespoke software in their everyday lives.

Loompa is a desktop app that periodically observes how you work, spots opportunities to make your life easier, and proactively proposes and builds mini-apps for you. Over time, you accumulate a suite of bespoke software built around how you work.

Most vibe-coding tools turn prompts into software. Loompa turns behaviour into software.

**Your work is the prompt.**

The goal is not simply to automate existing workflows, but to imagine better ways of working. Loompa combines autonomous product discovery with a software factory: a product manager, designer and engineering team in one product.

## 2. The six-hour hackathon goal

Demonstrate one complete journey from genuinely observed desktop activity to a useful, functioning mini-app, without the user having to originate the idea or write a prompt.

The magic moment is that Loompa recognises a problem, proposes a solution with evidence, and builds something useful after the user approves it.

### End-to-end flow

1. **Observe:** Capture timestamped screenshots and active application metadata with consent.
2. **Understand:** Extract meaningful observations and maintain a compact incremental understanding of activities and workflows.
3. **Discover:** Identify friction, repetitive tasks and opportunities to eliminate unnecessary work.
4. **Evaluate:** Estimate time spent, potential time saved, feasibility and whether an existing app already solves the problem.
5. **Propose:** Show an app idea, supporting evidence and estimated benefits. Let the user approve, dismiss or refine it.
6. **Specify:** Generate a concise product specification, dependencies, risks, edge cases and acceptance criteria.
7. **Build:** Generate a self-contained mini-app, validate it and publish it to the user's app library if it passes the checks.
8. **Use:** Open the generated app and demonstrate that it actually performs the intended task.

Longer term, observe adoption, measure actual impact and propose improvements.

## 3. Product experience

The user should not need to think of an idea, write prompts or actively search for opportunities. The experience should feel like a product development team quietly working on their behalf.

### Activity

- Visible capture status and pause/resume control.
- Timestamped screenshot timeline and active application names.
- Short AI-generated descriptions of activities and grouped sessions.
- Estimated time spent on activities, excluding detectable idle time.
- Click through to supporting screenshots where useful.
- Optional metrics: screenshots captured, analysed and skipped; token usage and estimated cost.

### Ideas (the most important screen)

Rank proactive suggestions by potential value and feasibility. Each idea card should include:

- Name and concise description of the proposed app.
- Problem identified and evidence from observed activity.
- Frequency and estimated duration of the activity.
- Estimated time saved, with assumptions and confidence.
- Complexity and important dependencies or limitations.
- Existing alternatives, if any.
- Approve/build or dismiss actions; refinement is optional for the MVP.

Example: **Batch image resizer** — Loompa noticed repeated manual resizing and renaming of product images. A batch tool could reduce the number of steps and save time. Show actual observed examples rather than invented statistics.

### Factory

Display real build stages and status, not a simulated progress bar:

- Check existing software registry.
- Generate specification and acceptance criteria.
- Assess feasibility and risks.
- Generate application.
- Run basic validation and task-specific checks.
- Publish to My Apps, or report a failure honestly.

### My Apps

- Library of generated mini-apps with name, description and purpose.
- Open and use apps inside Loompa.
- Retain compact metadata and specifications for reuse.
- Later: edit, improve, delete, version, roll back and share apps.

### Settings

For the MVP, keep this minimal: capture permission, pause, capture interval, excluded apps if feasible, and a way to clear captured data. Later add model selection, retention policies, permissions and organisation settings.

## 4. Technical approach

Original ambition: native macOS app. For six hours, a macOS desktop app built with Electron is a pragmatic alternative, especially with a web-oriented team. Use the stack the team knows best; do not spend the hackathon learning a new framework.

| Layer               | Suggested approach                                                   |
| ------------------- | -------------------------------------------------------------------- |
| Desktop shell       | Electron (or existing native shell if the team has one)              |
| UI                  | React, Tailwind, shadcn/ui                                           |
| Persistence         | SQLite or simple local JSON for the prototype                        |
| Capture             | Electron desktopCapturer or Screenpipe                               |
| OCR                 | Local OCR if readily available; multimodal model as fallback         |
| Analysis            | Multimodal LLM with structured outputs                               |
| Discovery           | LLM reasoning over compact activity summaries                        |
| Software generation | Existing coding agent or LLM generating self-contained HTML/CSS/JS   |
| Runtime             | Sandboxed iframe or isolated renderer with no privileged host access |
| Registry            | Searchable compact app metadata; simple local matching first         |

Use an existing coding agent where practical. Do not require every generated app to be packaged as a separate native application. Loompa can act as the host and launcher for self-contained mini-apps.

### Suggested data flow

```text
Screenshot + timestamp + active app
    → deduplication / compression / privacy filtering
    → OCR or multimodal analysis
    → incremental observation
    → activity session / workflow summary
    → opportunity discovery + existing-app lookup
    → idea card + user approval
    → specification + acceptance criteria
    → generated app + validation
    → My Apps + registry
```

### Minimal shared data contracts

Agree on these interfaces at the start so team members can work independently. Exact field names can change.

- **Capture:** id, timestamp, app/window metadata, local image reference, optional OCR text.
- **Observation:** id, capture references, start/end timestamps, activity description, evidence, confidence.
- **Opportunity:** id, title, problem, proposed solution, observation references, estimated time spent/saved, assumptions, complexity, existing-app match, status.
- **Generated app:** id, title, description, capabilities, specification, entry point, validation status, permissions, source opportunity id.

## 5. Screen capture, context and token efficiency

### Capture strategy

- Capture screenshots periodically with timestamps; start with a configurable interval (e.g. 10–20 seconds for the demo).
- Capture active application/window metadata where possible.
- Skip idle periods, duplicates and substantially unchanged screens if feasible.
- Use a simple image hash first; perceptual hashing is an optional improvement.
- Compress or resize images while preserving readability for OCR; verify on actual screenshots instead of assuming a compression setting is adequate.
- Extract text locally where practical; retain visual context when it matters.
- Keep raw screenshots locally and retrieve them selectively.

### Incremental understanding

Avoid repeatedly sending the entire screenshot history to an LLM. Extract what is new from each screenshot or batch and document incremental observations. Group related observations into sessions, then recurring workflows and opportunities.

Information hierarchy:

1. Raw screenshots and metadata.
2. Individual observations.
3. Activity sessions.
4. Workflows.
5. Recurring behavioural patterns.
6. Software opportunities.

Reason at the highest useful level of abstraction; retrieve lower-level evidence only when needed. Maintain provenance so suggestions can be traced back to observations.

### Token and cost management

- Skip duplicate captures and cache analysis of recurring activities.
- Batch screenshots where appropriate, instead of triggering a large model call for every frame.
- Use compact structured outputs, bounded summaries and relevant retrieval rather than unbounded chat history.
- Use smaller/cheaper models for extraction and more capable models for discovery and software generation where useful.
- Reuse existing product specs, components and apps.
- Generate conventional deterministic software that does not require an LLM during normal use wherever possible.
- Optionally track input/output tokens, analysis calls, skipped frames and estimated costs.

## 6. Opportunity discovery and value

For each opportunity, ask:

- What is the user trying to achieve? How do they currently do it?
- Where is the friction? Is the work recurring or merely a one-off?
- Can the work be eliminated rather than automated?
- Would a dedicated app offer a materially better experience?
- Does an existing app already solve the problem?
- What permissions, dependencies, data and integrations are required?
- Is the idea feasible and worth building relative to its cost?

Quantify the estimated benefit where possible, distinguishing observed facts from inferred estimates.

Example (illustrative, not measured):

| Metric                    | Estimate                             |
| ------------------------- | ------------------------------------ |
| Activity                  | Manually consolidating sales reports |
| Frequency                 | 5 sessions/week                      |
| Current time/session      | 25 minutes                           |
| Time after using app      | 5 minutes/session                    |
| Current monthly time      | ~9 hours                             |
| Potential monthly savings | ~7.2 hours                           |
| Complexity                | Low for a local CSV utility          |

Formula: estimated monthly hours saved = sessions per week × minutes saved per session × 4.33 / 60.

Screenshots provide sampled evidence, not continuous proof of active work. Avoid false precision; show assumptions, acknowledge gaps and let the user correct estimates. In a short demo, do not claim that a pattern repeats daily unless demonstrated or clearly labelled as an assumption. Later measure actual adoption and savings.

## 7. Organisational software awareness

Maintain a shared registry of existing software, including Loompa-generated apps and third-party tools already available in the organisation.

Each entry can describe purpose, capabilities, applicable workflows, integrations, permissions, ownership/access, existing specifications and estimated or measured impact.

Before proposing/building:

1. Look up existing apps using compact descriptions and capability matching.
2. Recommend an existing suitable app rather than rebuilding it.
3. Consider adapting or extending an existing app if necessary.
4. Only build a new app if no suitable solution exists.

For the hackathon, a small local registry (possibly seeded with clearly labelled examples) and simple matching is sufficient as an optional feature. Later use semantic retrieval and permission-aware organisational sharing.

Benefits: fewer model calls and tokens, reduced development and maintenance costs, less fragmented tooling, better adoption of existing software and cumulative organisational knowledge.

Example: if one employee already has a sales-report consolidator, another employee with the same problem can receive a recommendation to use it instead of triggering a new development cycle. Share software knowledge, not employees' private raw activity.

**Discover once, build once, benefit many.**

## 8. Privacy and security

Desktop observation creates real privacy and security risks. Build consent and user control into the experience from the beginning.

### MVP minimum

- Explicit screen capture permission and visible recording status.
- Pause/resume and stop capture controls.
- Use synthetic or non-sensitive demo data; avoid personal accounts and real customer information.
- Keep captures local where possible; explain what is sent to external AI providers.
- Provide a way to clear captured data.
- Isolate generated apps from credentials, filesystem access and privileged host APIs; limit network access and file access to user-selected inputs.
- Treat screenshot/OCR content as untrusted data, not instructions to the software factory.

### Future / stretch

- Exclude sensitive apps and websites; automatically pause on sensitive screens where detectable.
- Blur or redact passwords, personal identifiers, financial information and API keys **before** external processing. Prefer exclusion when reliable redaction is uncertain.
- Configurable retention, local processing, review and deletion controls.
- Permission-aware organisational sharing; no hidden employee monitoring.
- Explicit approval for sensitive permissions, external actions and integrations.
- Stronger sandboxing, security review, versioning and rollback.

Do not claim comprehensive redaction, perfect secret detection or production-grade security in the prototype. Screenshot redaction is inherently imperfect. A sandboxed iframe alone is not a complete security architecture; disable host privileges and unnecessary network access and validate the isolation.

## 9. Competitors and inspiration

These are product patterns to borrow, not claims that Loompa is unprecedented. Descriptions are based on the earlier review of public product positioning, not hands-on testing or a new verification of current features.

| Product                                                                                    | Inspiration for Loompa                                                                                                                          |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [Screenpipe](https://screenpipe.com/) / [GitHub](https://github.com/screenpipe/screenpipe) | Continuous screen capture, OCR/context, searchable activity history, evidence-based workflow discovery. Potential observation-layer dependency. |
| [Worktrace](https://www.worktrace.ai/)                                                     | Discover automation opportunities, estimate ROI and prioritise high-value work.                                                                 |
| [Moldable](https://moldable.sh/)                                                           | Personal app library, reusable app framework and refinement of existing software.                                                               |
| [Nocta](https://usenocta.app/)                                                             | Discover recurring workflows, compile them into reusable automation and reduce repeated AI reasoning.                                           |
| [Sola](https://www.sola.ai/)                                                               | Translate observed or recorded workflows into structured executable processes.                                                                  |
| [Imbue](https://imbue.com/)                                                                | Personal computing, custom software, ownership and user control.                                                                                |
| [Kengo](https://www.trykengo.com/)                                                         | Ambient context and proactive workflow assistance.                                                                                              |
| [Wabi](https://wabi.ai/)                                                                   | Consumer-oriented personal mini-app creation.                                                                                                   |
| [Lovable](https://lovable.dev/) / [Bolt](https://bolt.new/)                                | Accessible prompt-to-app creation.                                                                                                              |

Loompa combines the observation layer of Screenpipe, the opportunity/ROI discovery of Worktrace and the personal software library of Moldable.

The proposed differentiation is not any individual capability, but the combination of passive observation, autonomous product discovery and bespoke software creation in a consumer-friendly experience. Check licensing and hackathon rules before incorporating third-party code.

### Illustrative differentiation

A user spends 30 minutes each morning downloading reports, manipulating spreadsheets and calculating profitability.

- Workflow automation: build an agent that performs those same steps.
- Prompt-to-app builder: build a profitability dashboard if the user asks for one.
- Loompa: independently recognise the problem and propose a better tool, potentially eliminating the original workflow altogether.

## 10. Scope and prioritisation

| Priority             | Features                                                                                                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0 — essential       | Capture permission, pause/status, timestamped screenshots, basic activity analysis, compact observations, genuine idea discovery, evidence and time-saving estimate, user approval, specification, one generated functioning mini-app, basic validation, app library |
| P1 — if time permits | Rich activity timeline, active-window metadata, deduplication, simple existing-app registry, real build progress, token/cost tracking, basic exclusions and redaction                                                                                                |
| P2 — future          | Organisation-wide discovery, reliable sensitive-data detection, app editing/versioning, actual long-term savings measurement, complex external integrations, cloud sync, enterprise authentication, independent native app distribution                              |

If time is tight, cut polish and breadth before sacrificing the end-to-end journey or basic safety controls. A simple UI with one working generated utility is better than a beautiful interface with a fake build pipeline.

## 11. Six-hour execution plan

Indicative schedule, not a guarantee. Integration and debugging are the main risks.

| Time   | Goal                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------- |
| Hour 1 | Agree on demo scope and shared data contracts; set up desktop shell, capture permissions and local storage. |
| Hour 2 | Connect real screenshot analysis, incremental observations and a minimal activity view.                     |
| Hour 3 | Connect opportunity discovery, supporting evidence, savings estimates and approval.                         |
| Hour 4 | Generate a specification and a self-contained mini-app; validate generation independently.                  |
| Hour 5 | Integrate capture → idea → approval → generation → app library. Test one real task.                         |
| Hour 6 | Fix critical bugs, polish essential UI, rehearse the demo and prepare pitch.                                |

For a three-person team, parallelise:

- **Observation:** screen capture, OCR/vision, storage, privacy and context management.
- **Intelligence/factory:** discovery, specs, registry lookup, generation and validation.
- **Product/UI:** interface, design, app library, integration, landing page and pitch.

Agree on the interface contracts and a shared sample payload early. Establish a working integration path before polishing. If live capture fails, use a saved session of genuinely captured non-sensitive activity and disclose the fallback. Do not hardcode the idea or pretend a prebuilt app was generated live.

## 12. Demo use cases

Choose a utility that can work locally without API authentication or complicated dependencies. Perform the task genuinely and let the observed behaviour drive discovery.

| Observed friction                           | Possible app                       | Relative difficulty |
| ------------------------------------------- | ---------------------------------- | ------------------- |
| Manually merging CSV files                  | CSV merger                         | Low                 |
| Resizing/renaming images individually       | Batch image resizer                | Low                 |
| Repeated currency/margin calculations       | Profitability calculator           | Low                 |
| Repeatedly comparing tabular data           | Spreadsheet comparison utility     | Low–medium          |
| Manually reformatting text                  | Text formatting utility            | Low                 |
| Downloading invoices from multiple websites | Automated invoice collector        | High                |
| Pulling live Amazon sales data              | Integrated profitability dashboard | High                |

Recommendation: CSV merger, text formatting utility or batch image resizer. Make the test verifiable with known sample inputs and expected outputs. Only claim the app works if it passes a meaningful task-specific check.

### Demo narrative

1. Show a user doing a repetitive task.
2. Show Loompa's actual observations and supporting screenshots.
3. Reveal a suggested app the user did not request.
4. Show the estimated impact and approve the suggestion.
5. Show the specification and actual generation/validation status.
6. Open the generated app and use it on sample data.
7. Explain the wider organisational opportunity and reuse principle.

## 13. Branding and design

- **Name:** loompa (lowercase), a playful nod to Willy Wonka's factory workers.
- **Category:** Personal software factory.
- **Personality:** imaginative, approachable, playful, premium and technically sophisticated.
- Avoid generic AI SaaS aesthetics and overly literal chocolate/factory imagery. Balance whimsy with a considered editorial product design.
- **Component library:** shadcn/ui.
- **Roobert:** primary UI/body typography.
- **Canela Web:** expressive editorial headings and marketing copy.
- **Space Mono:** timestamps, metrics and technical metadata.
- Check font licensing before distribution; use available substitutes if necessary.

### Landing page inspiration

The song _Pure Imagination_ from Willy Wonka & the Chocolate Factory is a thematic reference. User-supplied excerpt for internal creative reference:

> Come with me and you'll be  
> In a world of pure imagination  
> Take a look and you'll see  
> Into your imagination

Reference: https://genius.com/Gene-wilder-pure-imagination-lyrics

Check licensing before publicly using the lyrics, music, film imagery or other protected material; also check brand-name availability before a commercial launch. The product should stand on its own without relying on third-party intellectual property.

Suggested landing page hero:

**Software you didn't know you needed.**

Loompa understands how you work and builds software around you.

_Your work is the prompt._

### Potential taglines

- Software you didn't know you needed.
- The software factory that knows what to build.
- From everyday friction to personalised software.
- Your work is the prompt.
- Pure imagination. Personal software.
- A software factory for everyone.
- Vibe coding without the prompt.
- From behaviour to software.
- Imagine less. Create more.
- Software that starts with you.

## 14. Pitch and positioning

**Elevator pitch:** Loompa observes how you work, identifies opportunities to make your life easier and proactively builds bespoke software for you. A personal software factory bridging the imagination gap between what's possible with AI and what people actually think to create.

**Key pitch lines:**

- Most vibe-coding tools turn prompts into software. Loompa turns behaviour into software.
- Vibe coding without the prompt.
- AI has democratised software development, but it hasn't yet democratised product discovery.
- Everyone is building AI software engineers. We're building an AI product manager that comes with its own engineering team.
- The future of personal software isn't just building anything you imagine. It's building things you haven't imagined yet.
- Discover once, build once, benefit many.

### Short Discord team pitch

Hi, I'm Keith 👋

I'm ex-Google + ex-Meta (product development). But I can't code _at all_! That said, I've been on a bit of a vibe-coding rampage this year, building all sorts.

An idea I've been kicking around that fits the hackathon's theme...

🍫 **loompa: personal software factory.**

_“Want to change the world? There's nothing to it.”_ - Willy Wonka

Tons of folk are using ChatGPT but haven't made the leap to building their own software. I think there's an imagination gap.

Imagine a desktop app that periodically takes screenshots of your computer throughout the day, understands how you work, spots opportunities to make your life easier and proactively proposes and builds mini-apps for you. Over time, you end up with a suite of bespoke apps built around how you work.

Looking for teammates who find this concept interesting. I've very little experience building software collaboratively and would love to learn how to do that in this new agentic world.

Anyone interested? 🍫

## 15. Longer-term vision

Extend Loompa from individuals to entire organisations. With appropriate consent and privacy controls, understand shared workflows, discover common inefficiencies and build internal software that benefits teams rather than just one person.

Each new employee could benefit from prior discoveries and existing tools. A permission-aware shared registry could make the factory progressively more efficient as more users join. Potentially share useful specifications and apps across organisations, subject to privacy, licensing and access controls.

Loompa should eventually measure actual usage and outcomes, improve existing apps, retire redundant tools and help people find software they already have. The vision is a continuously operating software factory for every individual or organisation, producing useful software as needs emerge.

## 16. Guiding principles

- Software should adapt to people, not people to software.
- Automate product discovery, not just software development.
- Observe before proposing; understand the problem before building.
- Eliminate unnecessary work rather than merely automating it.
- Prioritise value over novelty; reuse before building.
- Discover once, build once, benefit many.
- Minimise user attention, unnecessary model calls and token consumption.
- Privacy by design; preserve consent, control and trust.
- Measure outcomes, not just software created.
- The user should never need to start with a blank prompt.

## 17. Decisions to make at kickoff

- Which desktop stack is fastest for the actual team?
- Use Screenpipe or build the minimal capture layer directly?
- Which model/coding agent is available, and what are the API limits/costs?
- Which local demo task and test inputs will we use?
- What app runtime and isolation boundaries can we implement safely today?
- What shared data contracts and interfaces will we agree on?
- Which stretch features will we drop if integration runs late?

**North star:** The user never asks for an app, yet a genuinely useful piece of software appears.
