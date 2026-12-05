import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeCapture, type Describer } from "@/server/analysis";
import { listBuilds } from "@/server/builds";
import { deleteCaptures, saveCapture } from "@/server/captures";
import { get, openDb, useDb } from "@/server/db";
import { createDevice, deviceForToken } from "@/server/devices";
import {
  approveIdea,
  collectShots,
  discoveryState,
  dismissIdea,
  hoursPerMonth,
  MAX_IDEAS,
  resetDiscovery,
  restoreIdea,
  newSignals,
  MAX_IMAGES,
  pickImages,
  runDiscovery,
  startDiscovery,
  toSessions,
  type Discoverer,
  type Found,
} from "@/server/discovery";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const USER = "k@example.com";
const MIN = 60_000;
const PRD = "## Problem\nChecking lot coverage by hand.\n## Acceptance checks\n1. 300 m² lot, 120 m² → 40%";

const describer =
  (over: object = {}): Describer =>
  async () => ({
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
      ...over,
    },
    model: "test-model",
    inputTokens: 100,
    outputTokens: 10,
  });

const answer = (ids: number[][], over: Partial<Found["ideas"][number]> = {}): Found => ({
  patterns: [
    {
      key: "p1",
      name: "Permit intake check",
      summary: "Opens an application, looks up the parcel and works out lot coverage.",
      steps: ["Open application", "Look up parcel", "Work out coverage"],
      apps: ["ePermits", "Parcel Viewer"],
      occurrences: ids.map((capture_ids) => ({ capture_ids })),
    },
  ],
  ideas: [
    {
      pattern_key: "p1",
      name: "Permit checker",
      blurb: "Checks an application against its zone's limits.",
      problem: "Every application is checked by hand in three systems.",
      solution: "Paste the application; it finds the zone's limits and drafts the letter.",
      evidence_capture_ids: ids.flat(),
      minutes_saved: 5,
      times_per_week: 10,
      assumptions: ["Seen twice in a day."],
      limitations: ["Doesn't file anything."],
      alternatives: "",
      confidence: "high",
      complexity: "medium",
      prd: PRD,
      ...over,
    },
  ],
});

const fake = (found: Found): Discoverer & ReturnType<typeof vi.fn> =>
  vi.fn(async () => ({ found, model: "test-discovery", inputTokens: 5000, outputTokens: 900 }));

describe("looking for ideas", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "loompa-discovery-"));
  process.env.DATA_DIR = dir;
  process.env.OPENAI_API_KEY = "test-key";
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  let device: NonNullable<ReturnType<typeof deviceForToken>>;
  let n = 0;
  /** A described screenshot taken `minutesAgo` minutes ago. */
  const shot = async (minutesAgo: number, over: object = {}, dev = device) => {
    const { capture } = saveCapture(
      dev,
      {
        client_id: `c${n++}`,
        captured_at: new Date(Date.now() - minutesAgo * MIN).toISOString(),
        app_name: "Safari",
        window_title: "ePermits",
      },
      { mime: "image/png", data: png },
    );
    await analyzeCapture(capture.id, describer(over));
    return capture.id;
  };
  const start = (withImages = false) => startDiscovery(USER, withImages).run.id;

  beforeEach(() => {
    useDb(openDb(":memory:"));
    device = deviceForToken(createDevice(USER, {}).token)!;
  });

  it("reads only the user's own, described, non-sensitive screenshots from the last week, oldest first", async () => {
    const a = await shot(30);
    const b = await shot(20);
    await shot(10, { sensitive: true, sensitive_reason: "A bank balance" });
    await shot(8 * 24 * 60); // too old
    const other = deviceForToken(createDevice("someone@example.com", {}).token)!;
    await shot(5, {}, other);
    expect(collectShots(USER).map((s) => s.id)).toEqual([a, b]);
  });

  it("splits sessions on a gap of more than 10 minutes, and picks images across sessions", async () => {
    const ids = [await shot(100), await shot(95), await shot(60), await shot(58), await shot(57)];
    const sessions = toSessions(collectShots(USER));
    expect(sessions.map((s) => s.shots.map((x) => x.id))).toEqual([ids.slice(0, 2), ids.slice(2)]);
    expect(pickImages(sessions, 2).map((s) => s.id)).toEqual([ids[0], ids[2]]);
    expect(pickImages(sessions).length).toBe(5);
  });

  it("works out monthly hours with the brief's formula", () => {
    expect(hoursPerMonth(5, 10)).toBe(3.6); // 5 × 10 × 4.33 / 60 = 3.608
    expect(hoursPerMonth(0, 10)).toBe(0);
  });

  it("stores patterns and ideas, keeping only screenshots it was given", async () => {
    const ids = [await shot(120), await shot(116), await shot(60), await shot(52)];
    const discover = fake(
      answer([
        [ids[0], ids[1], 99999],
        [ids[2], ids[3]],
      ]),
    );
    const run = start();
    await runDiscovery(run, discover);

    expect(discover).toHaveBeenCalledOnce();
    const input = discover.mock.calls[0][0];
    expect(input.images).toEqual([]);
    expect(input.text).toContain(`#${ids[0]}`);
    expect(input.text).toContain("Session 2");

    const state = discoveryState(USER);
    expect(state.run).toMatchObject({ status: "done", screenshots: 4, sessions: 2, patterns: 1, ideas: 1 });
    expect(state.run?.input_tokens).toBe(5000);
    const [p] = state.patterns;
    expect(p.times_seen).toBe(2);
    expect(p.occurrences[0].capture_ids).toEqual([ids[0], ids[1]]);
    expect(p.minutes_observed).toBe(12); // 4 min + 8 min
    const [idea] = state.ideas;
    expect(idea.evidence).toEqual(ids);
    // 5 min saved is under the 6 min the work took each time, so it stands.
    expect(idea).toMatchObject({ minutes_saved: 5, times_per_week: 10, hours_per_month: 3.6, status: "new" });
    expect(idea.pattern?.id).toBe(p.id);
  });

  it("leaves deleted screenshots out of an idea's evidence", async () => {
    const ids = [await shot(120), await shot(116), await shot(60), await shot(52)];
    await runDiscovery(
      start(),
      fake(
        answer([
          [ids[0], ids[1]],
          [ids[2], ids[3]],
        ]),
      ),
    );
    deleteCaptures(USER, [ids[1], ids[2]]);
    expect(discoveryState(USER).ideas[0].evidence).toEqual([ids[0], ids[3]]);
  });

  it("caps the time saved at the time the work was seen to take", async () => {
    const ids = [await shot(120), await shot(118), await shot(60), await shot(58)];
    await runDiscovery(start(), fake(answer([ids.slice(0, 2), ids.slice(2)], { minutes_saved: 30 })));
    const [idea] = discoveryState(USER).ideas;
    expect(idea.minutes_saved).toBe(2);
    expect(idea.hours_per_month).toBe(hoursPerMonth(2, 10));
    expect(idea.assumptions.at(-1)).toMatch(/Capped/);
  });

  it("drops ideas with no known pattern or no real PRD", async () => {
    const ids = [await shot(20), await shot(18)];
    const found = answer([ids]);
    found.ideas.push({ ...found.ideas[0], pattern_key: "nope" }, { ...found.ideas[0], prd: "short" });
    await runDiscovery(start(), fake(found));
    expect(discoveryState(USER).ideas).toHaveLength(1);
  });

  it("sends images only when asked, at most MAX_IMAGES", async () => {
    for (let i = 0; i < MAX_IMAGES + 3; i++) await shot(60 - i);
    const discover = fake(answer([]));
    await runDiscovery(start(true), discover);
    const { images } = discover.mock.calls[0][0];
    expect(images).toHaveLength(MAX_IMAGES);
    expect(images[0]).toMatchObject({ mime: "image/png" });
    expect(Buffer.from(images[0].data)).toEqual(Buffer.from(png));
    expect(discoveryState(USER).run).toMatchObject({ with_images: true, images: MAX_IMAGES });
  });

  it("re-running replaces undecided ideas but keeps approved and dismissed ones", async () => {
    const ids = [await shot(20), await shot(18)];
    await runDiscovery(start(), fake(answer([ids])));
    await runDiscovery(start(), fake(answer([ids], { name: "Second" })));
    await runDiscovery(start(), fake(answer([ids], { name: "Third" })));
    let state = discoveryState(USER);
    expect(state.ideas.map((i) => i.name)).toEqual(["Third"]);

    dismissIdea(USER, state.ideas[0].id);
    await runDiscovery(start(), fake(answer([ids], { name: "Fourth" })));
    approveIdea(USER, discoveryState(USER).ideas[0].id);

    const discover = fake(answer([ids], { name: "Fifth" }));
    await runDiscovery(start(), discover);
    // The decided ones are named to the model so it doesn't suggest them again.
    expect(discover.mock.calls[0][0].text).toContain("approved: Fourth");
    expect(discover.mock.calls[0][0].text).toContain("dismissed: Third");
    state = discoveryState(USER);
    expect(state.ideas.map((i) => [i.name, i.status])).toEqual([
      ["Fifth", "new"],
      ["Fourth", "approved"],
    ]);
  });

  it("approving queues a factory build with the PRD, once", async () => {
    const ids = [await shot(20), await shot(18)];
    await runDiscovery(start(), fake(answer([ids])));
    const [idea] = discoveryState(USER).ideas;
    const approved = approveIdea(USER, idea.id);
    expect(approveIdea(USER, idea.id).build_id).toBe(approved.build_id);
    const builds = listBuilds(USER);
    expect(builds).toHaveLength(1);
    expect(builds[0]).toMatchObject({ id: approved.build_id, name: "Permit checker", status: "queued" });
    expect(get<{ prd: string; idea_id: number }>("SELECT prd, idea_id FROM builds")).toEqual({
      prd: PRD,
      idea_id: idea.id,
    });
    expect(() => dismissIdea(USER, idea.id)).toThrow(/approved/);
    expect(() => approveIdea("someone@example.com", idea.id)).toThrow(/No such idea/);
  });

  it("reuses a run that is still going, and records a failure", async () => {
    await shot(5);
    const first = startDiscovery(USER, false);
    expect(first.started).toBe(true);
    expect(startDiscovery(USER, true)).toMatchObject({ started: false, run: { id: first.run.id } });

    await runDiscovery(
      first.run.id,
      vi.fn(async () => Promise.reject(new Error("model down"))),
    );
    expect(discoveryState(USER).run).toMatchObject({ status: "failed", error: "model down" });
    expect(startDiscovery(USER, false).started).toBe(true);
  });

  it("groups repetitive screenshots by app and category, counting only those since the last finished run", async () => {
    await shot(50, { app: "Claude Desktop", category: "coding" });
    await shot(40, { app: "claude desktop ", category: "coding" });
    await shot(30, { app: "Terminal", category: "coding" });
    await shot(25, { repetitive: false });
    await shot(20, { sensitive: true });
    let s = newSignals(USER);
    expect(s).toMatchObject({ since: null, total: 3 });
    expect(s.groups.map((g) => [g.app.trim().toLowerCase(), g.count])).toEqual([
      ["claude desktop", 2],
      ["terminal", 1],
    ]);

    const runId = start();
    await runDiscovery(runId, fake(answer([])));
    expect(newSignals(USER)).toMatchObject({ total: 0, groups: [] });
    // A screenshot taken after the run started is new again.
    const { captured_at } = await (async () => {
      const id = await shot(-1);
      return get<{ captured_at: number }>("SELECT captured_at FROM captures WHERE id = ?", id)!;
    })();
    s = newSignals(USER, captured_at);
    expect(s.total).toBe(1);
    expect(s.since).not.toBeNull();
  });

  it("keeps at most MAX_IDEAS ideas", async () => {
    const ids = [await shot(20), await shot(18)];
    const found = answer([ids]);
    found.ideas = Array.from({ length: MAX_IDEAS + 2 }, (_, k) => ({ ...found.ideas[0], name: `Idea ${k}` }));
    await runDiscovery(start(), fake(found));
    expect(discoveryState(USER).ideas).toHaveLength(MAX_IDEAS);
  });

  it("restores a dismissed idea, which later runs no longer avoid", async () => {
    const ids = [await shot(20), await shot(18)];
    await runDiscovery(start(), fake(answer([ids])));
    const [idea] = discoveryState(USER).ideas;
    dismissIdea(USER, idea.id);
    expect(discoveryState(USER)).toMatchObject({ ideas: [], dismissed: [{ id: idea.id }] });

    expect(restoreIdea(USER, idea.id).status).toBe("new");
    expect(discoveryState(USER)).toMatchObject({ ideas: [{ id: idea.id }], dismissed: [] });
    const discover = fake(answer([ids]));
    await runDiscovery(start(), discover);
    expect(discover.mock.calls[0][0].text).not.toContain("Permit checker");
    expect(() => restoreIdea("someone@example.com", idea.id)).toThrow(/No such idea/);
  });

  it("reset clears runs, patterns and ideas but keeps builds, and waits for a running look", async () => {
    const ids = [await shot(20), await shot(18)];
    await runDiscovery(start(), fake(answer([ids])));
    const [idea] = discoveryState(USER).ideas;
    approveIdea(USER, idea.id);

    start(); // a look is going
    expect(() => resetDiscovery(USER)).toThrow(/Wait/);
    expect(() => resetDiscovery(USER, Date.now() + 11 * MIN)).not.toThrow(); // unless it died long ago

    expect(discoveryState(USER)).toMatchObject({ run: null, ideas: [], dismissed: [], patterns: [] });
    expect(listBuilds(USER)).toHaveLength(1);
    expect(newSignals(USER).total).toBe(2); // the screenshots count as new again
  });

  it("finishes at once when there is nothing to read", async () => {
    const discover = fake(answer([]));
    await runDiscovery(start(), discover);
    expect(discover).not.toHaveBeenCalled();
    expect(discoveryState(USER).run).toMatchObject({ status: "done", screenshots: 0 });
  });
});
