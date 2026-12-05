import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeCapture, type Describer } from "@/server/analysis";
import { listBuilds } from "@/server/builds";
import { saveCapture } from "@/server/captures";
import { all, get, openDb, useDb } from "@/server/db";
import { createDevice, deviceForToken } from "@/server/devices";
import { discoveryState, resetDiscovery, runDiscovery, startDiscovery, type Found, type Refiner } from "@/server/discovery";
import {
  draftQuestions,
  htmlToText,
  pageWords,
  pageScripts,
  specAction,
  specState,
  urlsIn,
  writeSpec,
  type Asked,
  type Fetcher,
  type ModelInput,
  type SpecModel,
  type Written,
} from "@/server/spec";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const USER = "k@example.com";
// The closer look is tested on its own; elsewhere it fails, which keeps ideas as they were found.
const noCloserLook: Refiner = async () => {
  throw new Error("no closer look in this test");
};
const PRD = "## Problem\nChecking lot coverage by hand.\n## Acceptance checks\n1. 300 m² lot, 120 m² → 40%";
const CODE_PAGE = `<!doctype html><html><head><title>Title 17</title><style>p{}</style></head><body>
<h1>17.20 Zone limits</h1><table><tr><th>Zone</th><th>Max coverage</th></tr><tr><td>R-1</td><td>40&nbsp;%</td></tr></table>
<script>alert(1)</script></body></html>`;

const describer: Describer = async () => ({
  analysis: {
    title: "Checking a permit application",
    activity: "Comparing the site plan with the zoning rules.",
    app: "Safari",
    category: "documents" as const,
    details: ["Lot area 300 m²"],
    repetitive: true,
    repetitive_reason: "Done for every application.",
    sensitive: false,
    sensitive_reason: "",
  },
  model: "m",
  inputTokens: 1,
  outputTokens: 1,
});

const found = (ids: number[]): Found => ({
  patterns: [
    {
      key: "p1",
      name: "Permit intake check",
      summary: "Checks an application against the zone's limits.",
      steps: ["Open application", "Look up parcel"],
      apps: ["ePermits"],
      kinds: ["look_up", "check_rules", "write_template"],
      inputs: ["Application: height, footprint, parcel number"],
      rules: ["R-1: height at most 9.0 m, coverage at most 40%"],
      outputs: ["Accept or return, with a letter"],
      sources: [{ name: "ePermits", address: "http://city.test/portal", holds: "applications" }],
      occurrences: [{ capture_ids: ids }],
    },
  ],
  ideas: [
    {
      pattern_key: "p1",
      name: "Permit checker",
      blurb: "Checks an application against its zone's limits.",
      problem: "By hand.",
      solution: "Paste it in.",
      kinds: ["check_rules", "write_template"],
      removes: ["looking up the zone's limits", "typing the letter"],
      evidence_capture_ids: ids,
      minutes_saved: 1,
      times_per_week: 10,
      assumptions: [],
      limitations: [],
      alternatives: "",
      confidence: "high",
      complexity: "medium",
      prd: PRD,
    },
  ],
});

const asked: Asked = {
  questions: [
    {
      kind: "url",
      prompt: "Where is the zoning code?",
      why: "The limits come from it.",
      options: [],
      suggested: "http://city.test/code.html",
      suggested_options: [],
    },
    {
      kind: "document",
      prompt: "Paste your letter template",
      why: "The app writes it word for word.",
      options: [],
      suggested: "",
      suggested_options: [],
    },
    {
      kind: "checklist",
      prompt: "What changes each time?",
      why: "These are the app's inputs.",
      options: ["Application ID", "Parcel number", "Footprint"],
      suggested: "",
      suggested_options: ["Parcel number", "Made up"],
    },
    { kind: "choice", prompt: "No options given", why: "", options: [], suggested: "x", suggested_options: [] },
    { kind: "text", prompt: "  ", why: "", options: [], suggested: "", suggested_options: [] },
  ],
};

const summary = {
  what: "Checks permits.",
  inputs: ["Parcel"],
  outputs: ["Decision"],
  rules: ["R-1: 40%"],
  wording: [],
  checks: ["300/120 → pass"],
  open_points: [],
};
const spec = (over: Partial<Written> = {}): Written => ({
  summary,
  prd: "## Problem\nThe final spec, long enough.",
  sources: [],
  ...over,
});

function model(writes: Written[], questions: Asked = asked) {
  const ask = vi.fn<(input: ModelInput) => Promise<Asked>>(async () => questions);
  const write = vi.fn<(input: ModelInput) => Promise<Written>>(async () => writes.shift() ?? spec());
  return { ask, write } satisfies SpecModel;
}
const fetcher: Fetcher & ReturnType<typeof vi.fn> = vi.fn(async (url: string) => {
  if (url.includes("broken")) throw new Error("The page answered 404");
  return { text: CODE_PAGE, type: "text/html" };
});

describe("finalize: questions, then the spec", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "loompa-spec-"));
  process.env.DATA_DIR = dir;
  process.env.OPENAI_API_KEY = "test-key";
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  let ideaId = 0;
  let n = 0;
  beforeEach(async () => {
    useDb(openDb(":memory:"));
    fetcher.mockClear();
    const device = deviceForToken(createDevice(USER, {}).token)!;
    const ids: number[] = [];
    for (const minutesAgo of [30, 26]) {
      const { capture } = saveCapture(
        device,
        {
          client_id: `c${n++}`,
          captured_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
          app_name: "Safari",
          window_title: "ePermits",
        },
        { mime: "image/png", data: png },
      );
      await analyzeCapture(capture.id, describer);
      ids.push(capture.id);
    }
    await runDiscovery(startDiscovery(USER, false).run.id, async () => ({
      found: found(ids),
      model: "m",
      inputTokens: 1,
      outputTokens: 1,
    }), noCloserLook);
    ideaId = discoveryState(USER).ideas[0].id;
  });

  const start = async (m: SpecModel) => {
    expect(specAction(USER, ideaId, { action: "start" })).toBe("draft");
    await draftQuestions(USER, ideaId, m);
    return specState(USER, ideaId);
  };
  const submit = async (m: SpecModel, answers: { id: number; answer: string | string[] }[]) => {
    expect(specAction(USER, ideaId, { action: "submit", answers })).toBe("write");
    await writeSpec(USER, ideaId, m, fetcher);
    return specState(USER, ideaId);
  };

  it("drafts questions from the idea and its screenshots, cleaning up what the model sends", async () => {
    const m = model([]);
    const s = await start(m);
    expect(s.status).toBe("asking");
    expect(s.round).toBe(1);
    const input = m.ask.mock.calls[0][0];
    expect(input.text).toContain("Permit checker");
    expect(input.text).toContain('window "ePermits"');
    expect(input.images).toHaveLength(2);

    // At most MAX_QUESTIONS (4); blank ones are dropped and a choice with no options becomes text.
    expect(s.questions.map((q) => q.kind)).toEqual(["url", "document", "checklist", "text"]);
    expect(s.questions[0].suggested).toBe("http://city.test/code.html");
    // Only real options are pre-ticked; a choice with no options becomes a text question.
    expect(s.questions[2].suggested).toEqual(["Parcel number"]);
    // Starting again does nothing while it's under way.
    expect(specAction(USER, ideaId, { action: "start" })).toBeNull();
  });

  it("reads the pages and documents the answers point to, then writes the spec", async () => {
    const m = model([]);
    const { questions: q } = await start(m);
    const s = await submit(m, [
      { id: q[0].id, answer: "http://city.test/code.html and http://broken.test/x" },
      { id: q[1].id, answer: "Dear {applicant},\nYour application {id} has been received and checked." },
      { id: q[2].id, answer: ["Application ID", "Footprint", "Not an option"] },
    ]);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["http://city.test/code.html", "http://broken.test/x"]);

    const text = m.write.mock.calls[0][0].text;
    expect(text).toContain("R-1 | 40 %"); // the page, as text
    expect(text).not.toContain("alert(1)");
    expect(text).toContain("Dear {applicant}"); // the pasted template
    expect(text).toContain("A: Application ID; Footprint");
    expect(text).toContain("couldn't be read: The page answered 404");

    expect(s).toMatchObject({ status: "ready", summary, prd: "## Problem\nThe final spec, long enough." });
    expect(s.sources.map((x) => [x.kind, x.error])).toEqual([
      ["url", ""],
      ["url", "The page answered 404"],
      ["document", ""],
    ]);
  });

  it("falls back on the screenshots when a page can't be read, and may ask for it to be pasted", async () => {
    const m = model([]);
    const { questions: q } = await start(m);
    await submit(m, [{ id: q[0].id, answer: "http://broken.test/portal.html#ePermits" }]);
    const input = m.write.mock.calls[0][0];
    expect(input.text).toContain(
      "# Pages that couldn't be read\n- http://broken.test/portal.html#ePermits: The page answered 404",
    );
    expect(input.text).toContain("counts as given, not assumed");
    expect(input.text).toContain("list it in open_points");
    expect(input.fullDetail).toBe(true); // the screenshots are the only copy of that page
    expect(input.images).toHaveLength(2); // every screenshot the idea has, up to the higher limit
    // What names the page in a screenshot: its #fragment and its file name.
    expect(pageWords("https://city.test/demo/parcels.html#KF-102-014")).toEqual(["kf-102-014", "parcels"]);
    expect(pageWords("not an address")).toEqual([]);
  });

  it("asks and writes following the idea's kinds of work and the steps it removes", async () => {
    const m = model([]);
    await start(m);
    const asked = m.ask.mock.calls[0][0].text;
    expect(asked).toContain("# Its kinds of work: Check against rules, Write from a template, Look up and gather");
    expect(asked).toContain("The steps it removes:\n- looking up the zone's limits");
    expect(asked).toContain("Rules seen:\n- R-1: height at most 9.0 m");
    expect(asked).toContain("ePermits: http://city.test/portal: applications");
    expect(asked).not.toContain("Sort and route"); // only the idea's kinds
  });

  it("reads the scripts a page draws itself from, and keeps the spec's data sources for the build", async () => {
    const page = `<html><body><div id="app"></div><script src="data.js"></script><script src="https://cdn.test/lib.js"></script><script src="/js/app.min.js"></script></body></html>`;
    expect(pageScripts("http://city.test/demo/queue.html", { text: page, type: "text/html" })).toEqual([
      "http://city.test/demo/data.js",
    ]);
    const local = vi.fn<Fetcher>(async (url) =>
      url.endsWith("data.js")
        ? { text: 'window.KF = { applications: [{ id: "BP-1", height_m: 8.4 }] };', type: "text/javascript" }
        : { text: page, type: "text/html" },
    );
    const m = model([
      spec({
        sources: [
          { address: "http://city.test/demo/data.js", holds: "Applications", format: "text" },
          { address: "http://city.test/demo/data.js#again", holds: "Duplicate", format: "text" },
          { address: "file:///etc/passwd", holds: "Not allowed", format: "text" },
          { address: "/demo/kestrel-falls/data.js#x", holds: "On loompa's own site", format: "text" },
        ],
      }),
    ]);
    const { questions: q } = await start(m);
    expect(specAction(USER, ideaId, { action: "submit", answers: [{ id: q[0].id, answer: "http://city.test/demo/queue.html" }] })).toBe("write");
    await writeSpec(USER, ideaId, m, local);
    expect(local.mock.calls.map((c) => c[0])).toEqual(["http://city.test/demo/queue.html", "http://city.test/demo/data.js"]);
    expect(m.write.mock.calls[0][0].text).toContain('height_m: 8.4');

    const s = specState(USER, ideaId);
    expect(s.data_sources).toEqual([
      { address: "http://city.test/demo/data.js", holds: "Applications", format: "text" },
      { address: "/demo/kestrel-falls/data.js", holds: "On loompa's own site", format: "text" },
    ]);
    specAction(USER, ideaId, { action: "build" });
    const build = specState(USER, ideaId).build_id;
    expect(all("SELECT url, holds FROM app_sources WHERE build_id = ?", build)).toEqual([
      { url: "http://city.test/demo/data.js", holds: "Applications" },
    ]);
  });

  it("writes the spec straight after one round of questions, with no follow-ups", async () => {
    const m = model([spec()]);
    await start(m);
    const s = await submit(m, []);
    expect(s.status).toBe("ready");
    expect(m.write).toHaveBeenCalledTimes(1);
    expect(s.questions.every((q) => q.round === 1)).toBe(true);
  });

  it("keeps to at most 4 questions, whatever the model sends", async () => {
    const [, , , noOptions, blank] = asked.questions;
    const many: Asked = {
      questions: [
        blank,
        noOptions,
        ...Array.from({ length: 6 }, (_, i) => ({ ...asked.questions[0], prompt: `Question ${i + 1}?` })),
      ],
    };
    const m = model([spec()], many);
    const s = await start(m);
    // Blank ones don't count; a choice with no options becomes a text question.
    expect(s.questions.map((q) => q.prompt)).toEqual(["No options given", "Question 1?", "Question 2?", "Question 3?"]);
    expect(s.questions[0]).toMatchObject({ kind: "text", options: [] });
  });

  it("fails clearly, and retries the step that failed", async () => {
    const m = model([spec({ prd: "" })]);
    await start(m);
    let s = await submit(m, []);
    expect(s).toMatchObject({ status: "failed", error: "The spec came back empty" });
    expect(specAction(USER, ideaId, { action: "retry" })).toBe("write");
    await writeSpec(USER, ideaId, m, fetcher);
    s = specState(USER, ideaId);
    expect(s.status).toBe("ready");
  });

  it("can go back to the questions from the summary, and Build hands the spec to the factory", async () => {
    const m = model([]);
    await start(m);
    await submit(m, []);
    expect(() => specAction(USER, ideaId, { action: "save", answers: [] })).toThrow(/no questions/);
    expect(specAction(USER, ideaId, { action: "edit" })).toBeNull();
    expect(specState(USER, ideaId).status).toBe("asking");
    expect(() => specAction(USER, ideaId, { action: "build" })).toThrow(/isn't ready/);
    await submit(m, []);

    specAction(USER, ideaId, { action: "build" });
    const s = specState(USER, ideaId);
    expect(s.idea_status).toBe("approved");
    const [build] = listBuilds(USER);
    expect(build).toMatchObject({ id: s.build_id, name: "Permit checker", status: "queued" });
    expect(get<{ prd: string }>("SELECT prd FROM builds WHERE id = ?", build.id)?.prd).toBe(
      "## Problem\nThe final spec, long enough.",
    );
    expect(() => specAction(USER, ideaId, { action: "edit" })).toThrow(/factory/);
  });

  it("marks a step that died as failed, and a model error as failed", async () => {
    specAction(USER, ideaId, { action: "start" });
    expect(specState(USER, ideaId, Date.now() + 11 * 60_000)).toMatchObject({
      status: "failed",
      error: "Stopped before it finished",
    });
    expect(specAction(USER, ideaId, { action: "retry" })).toBe("draft");
    await draftQuestions(USER, ideaId, { ask: async () => Promise.reject(new Error("model down")), write: vi.fn() });
    expect(specState(USER, ideaId)).toMatchObject({ status: "failed", error: "model down" });
  });

  it("keeps an idea being finalized when ideas are looked for again, and Reset clears it all", async () => {
    await start(model([]));
    await runDiscovery(startDiscovery(USER, false).run.id, async () => ({
      found: { patterns: [], ideas: [] },
      model: "m",
      inputTokens: 1,
      outputTokens: 1,
    }), noCloserLook);
    expect(discoveryState(USER).ideas.map((i) => [i.id, i.spec_status])).toEqual([[ideaId, "asking"]]);
    resetDiscovery(USER);
    expect(get<{ n: number }>("SELECT COUNT(*) AS n FROM spec_questions")?.n).toBe(0);
    expect(() => specState(USER, ideaId)).toThrow(/No such idea/);
  });

  it("only lets the idea's owner see or change it", async () => {
    await start(model([]));
    expect(() => specState("someone@example.com", ideaId)).toThrow(/No such idea/);
    expect(() => specAction("someone@example.com", ideaId, { action: "start" })).toThrow(/No such idea/);
  });
});

describe("reading pages", () => {
  it("turns HTML into text, keeping tables as rows", () => {
    expect(htmlToText(CODE_PAGE)).toBe("Title 17\n17.20 Zone limits\nZone | Max coverage\nR-1 | 40 %");
    expect(htmlToText("<p>a &amp; b &#8805; &#x3c;</p>")).toBe("a & b ≥ <");
  });

  it("finds addresses in an answer", () => {
    expect(urlsIn("See https://a.test/x, and http://b.test/y. Also https://a.test/x")).toEqual([
      "https://a.test/x",
      "http://b.test/y",
    ]);
  });
});
