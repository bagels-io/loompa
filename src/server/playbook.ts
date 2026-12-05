// The kinds of work loompa looks for, and the known way to remove each. Discovery names the kinds a
// pattern is made of; ideas, Finalize's questions and the spec follow from them. General on purpose:
// nothing here is about one app, domain or demo. Real jobs combine kinds, in order (for example:
// look up, then calculate, then check against rules, then write from a template).

export const KINDS = [
  "check_rules",
  "look_up",
  "calculate",
  "write_template",
  "rekey",
  "sort_route",
  "reconcile",
  "compile_report",
  "watch_changes",
  "other",
] as const;
export type Kind = (typeof KINDS)[number];

export type Play = {
  kind: Kind;
  /** A short name for people. */
  name: string;
  /** What it looks like in screenshots. */
  signs: string;
  /** What must be captured for a spec. */
  capture: string;
  /** The app shape that removes the work. */
  solution: string;
  /** What Finalize asks when it wasn't visible. */
  ask: string;
  /** What it adds to the spec. */
  spec: string;
};

export const PLAYBOOK: Play[] = [
  {
    kind: "check_rules",
    name: "Check against rules",
    signs:
      "A record open next to a reference (a code, policy, price list, checklist); values compared with limits; different outcomes (accept/reject, approve/return, pass/fail) for similar records.",
    capture:
      "Every rule with its exact numbers and units; which input each rule uses; the outcome of each case seen and why; what happens at exactly a limit.",
    solution:
      "The app applies the rules itself: one row per rule showing the value, the limit, the working and a pass/fail verdict, with an override and a reason for the person; a suggested overall outcome from the verdicts. The person still makes the final decision.",
    ask: "Where the rules come from (a page or document to read); what happens exactly at a limit; 2 to 3 past cases with their outcome and reasons.",
    spec: "## Rules: a table of every rule, its limit and the input it uses, and the boundary behaviour. Acceptance checks include a pass, a fail per rule and a case exactly at a limit.",
  },
  {
    kind: "look_up",
    name: "Look up and gather",
    signs:
      "The same identifier (a number, name, code) copied from one system and searched in another; a few fields read from each system for one record.",
    capture:
      "Each system's address; the key that links them; the fields read from each; whether the systems show the record by address (a link per record).",
    solution:
      "The app gathers everything about a record in one view, reading the systems itself where it can (see data sources), with a link to open each record in its system. No copying identifiers between systems.",
    ask: "Each system's address; which fields matter; whether a system can be read directly (a page, an export, an API) or must be typed in.",
    spec: "## Data sources (each system: address, what it holds, how to find a record, the fields used) and ## Inputs (what the person still types).",
  },
  {
    kind: "calculate",
    name: "Calculate",
    signs: "A calculator or spreadsheet used right after reading numbers; the same sum done for each record.",
    capture: "The formula; units; rounding and how the result is shown; the numbers seen and their results.",
    solution: "The app calculates from the inputs and shows the working, so the person can check it.",
    ask: "Confirm the formula, units and rounding; worked examples with the expected result.",
    spec: "## Rules: each formula with units and rounding, and worked examples that become acceptance checks.",
  },
  {
    kind: "write_template",
    name: "Write from a template",
    signs: "A template open; similar letters, emails, notes or replies typed with small changes; a fixed list of phrases.",
    capture: "The exact template; its placeholders; the item wording; which variant is used when (for example accept vs return).",
    solution:
      "The app drafts the text from the template, filled in and updated live from the record and the results (an item per failed rule, the right variant), with a Copy button. The person edits before sending.",
    ask: "The exact template and phrases (pasted or a link); when each variant is used; anything that must never be changed.",
    spec: "## Wording: the template word for word with placeholders, each item's wording, and when each variant applies.",
  },
  {
    kind: "rekey",
    name: "Re-key data",
    signs: "Values copied field by field from a document or one app into a form in another.",
    capture: "Source fields, target fields, formats, and any checks done while copying.",
    solution:
      "The app reads or accepts the source once (paste, upload, or a data source) and produces everything formatted for the target, ready to copy field by field or as one block.",
    ask: "The source and the target form; required formats; what is checked while copying.",
    spec: "## Inputs and outputs: a field map from source to target with formats.",
  },
  {
    kind: "sort_route",
    name: "Sort and route",
    signs: "A queue or inbox; each item read, then given a status, label, category or owner.",
    capture: "The categories; the clues that decide each; where each kind goes; examples of each.",
    solution: "The app suggests a category and destination for each item, with the clue it used; the person confirms or changes it.",
    ask: "The categories and their rules; examples of each; what to do when unsure.",
    spec: "## Rules: categories with their clues, and examples that become acceptance checks.",
  },
  {
    kind: "reconcile",
    name: "Match and reconcile",
    signs: "Two lists side by side (invoices and payments, orders and deliveries); items ticked off one by one.",
    capture: "The matching key; tolerances; what a mismatch looks like; what is done about one.",
    solution: "The app matches the lists itself and shows matched, unmatched and mismatched items, with the difference.",
    ask: "Where each list comes from; the matching rule and tolerance; how exceptions are handled.",
    spec: "## Rules: the matching key and tolerance, with examples of each result.",
  },
  {
    kind: "compile_report",
    name: "Compile a report",
    signs: "The same gathering repeated on a schedule; figures copied from several places into a document or slides.",
    capture: "The sources; the figures taken from each; the report's layout and wording.",
    solution: "The app reads the sources (or takes pasted figures) and drafts the report in its usual layout.",
    ask: "The report template; the sources; how often and for whom.",
    spec: "## Data sources, ## Wording (the report layout) and the figures' formulas.",
  },
  {
    kind: "watch_changes",
    name: "Check for changes",
    signs: "The same pages revisited to see whether a status changed; follow-up messages sent.",
    capture: "What is watched; what counts as a change; the follow-up sent and when.",
    solution: "The app reads the sources and lists what changed since last time, with the follow-ups drafted.",
    ask: "What to watch and where; what counts as done; the follow-up wording.",
    spec: "## Data sources, the change rules and ## Wording for follow-ups.",
  },
  {
    kind: "other",
    name: "Other",
    signs: "None of the above.",
    capture: "Inputs, the steps taken, and the outputs.",
    solution: "Name the observed steps the app removes, and how.",
    ask: "Whatever wasn't visible.",
    spec: "The sections the work needs.",
  },
];

export const kindName = (k: string) => PLAYBOOK.find((p) => p.kind === k)?.name ?? k;

/** The playbook as prompt text: every kind with its signs, what to capture and the solution. */
export function playbookText(parts: ("signs" | "capture" | "solution" | "ask" | "spec")[], only?: string[]): string {
  const labels = { signs: "Signs", capture: "Capture", solution: "Removes the work by", ask: "Ask", spec: "Spec" };
  return PLAYBOOK.filter((p) => !only || only.includes(p.kind))
    .map((p) => [`- ${p.kind} (${p.name})`, ...parts.map((k) => `    ${labels[k]}: ${p[k]}`)].join("\n"))
    .join("\n");
}

/** Data sources, for every prompt that deals with them. */
export const SOURCES_NOTE = `Data sources: the apps are internal tools. Where the screenshots show records being read from a system (a web page, an export, an API), that system can be a data source: the app reads it directly (as JSON, or by reading the page's text and HTML), through loompa, instead of the person copying values across. Note each system's address when it is visible (address bar, links, window title). Typing or pasting stays as the fallback when a source can't be reached.`;

/** The test every idea must pass. */
export const REMOVES_WORK = `Every idea must remove observed work: name the steps seen in the screenshots that the app makes unnecessary (looking up, calculating, deciding against rules, retyping, copying between systems). An idea that only moves values into a new form, or only records what the person decided, without reading, calculating, deciding or writing anything for them, does not remove work: don't propose it.`;
