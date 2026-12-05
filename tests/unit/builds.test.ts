import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  artSvg,
  deleteAppData,
  evidenceHtml,
  finishBuild,
  getBuild,
  isFactory,
  listBuilds,
  loadAppData,
  queueBuild,
  reportStatus,
  requeueBuild,
  saveAppData,
  saveEvidence,
  takeNextBuild,
  widgetHtml,
} from "@/server/builds";
import { openDb, useDb } from "@/server/db";

const prd = "## Problem\nThe clerk checks every application by hand.\n\n## Acceptance checks\n1. ...";
const widget = "<!doctype html><html><head><title>Permit checker</title></head><body>app</body></html>";
const stages = [
  { name: "Intake", state: "done", detail: "loompa" },
  { name: "Triage", state: "running", detail: "" },
];

describe("builds for the factory", () => {
  // env() is read once per process, so the token and folder are set before the first call.
  const dir = mkdtempSync(path.join(os.tmpdir(), "loompa-builds-"));
  process.env.DATA_DIR = dir;
  process.env.FACTORY_TOKEN = "a-factory-token-for-the-tests";
  beforeEach(() => useDb(openDb(":memory:")));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("queues a build and hands the oldest one to the factory once", () => {
    const first = queueBuild("a@example.com", { name: "Permit checker", blurb: "Checks permits.", prd });
    queueBuild("a@example.com", { name: "Second app", prd });
    expect(first.status).toBe("queued");

    const job = takeNextBuild();
    expect(job).toMatchObject({ id: first.id, name: "Permit checker", prd });
    expect(getBuild(first.id)!.status).toBe("building");
    expect(takeNextBuild()!.name).toBe("Second app");
    expect(takeNextBuild()).toBeNull();
  });

  it("rejects a build without a name or a real PRD", () => {
    expect(() => queueBuild("a@example.com", { name: "", prd })).toThrow(ZodError);
    expect(() => queueBuild("a@example.com", { name: "App", prd: "too short" })).toThrow(ZodError);
  });

  it("keeps the factory's latest report while a build is running", () => {
    const b = queueBuild("a@example.com", { name: "Permit checker", prd });
    takeNextBuild();
    expect(
      reportStatus(b.id, { stage: "Triage", stages, checks: { total: 40, passed: 12, failed: 1 }, agents: ["Tester"] }),
    ).toBe(true);
    expect(getBuild(b.id)).toMatchObject({
      stage: "Triage",
      stages,
      checks: { total: 40, passed: 12, failed: 1 },
      agents: ["Tester"],
    });
    // A big build can have more than 20 agents at work: the first 20 are kept, not the report refused.
    const many = Array.from({ length: 25 }, (_, i) => `Tester · S-R1-${i}`);
    expect(reportStatus(b.id, { stage: "Building", stages, agents: many })).toBe(true);
    expect(getBuild(b.id)!.agents).toEqual(many.slice(0, 20));
    // The live detail: every check as a cell, what each agent is doing, the latest events.
    const live = {
      round: 1,
      cells: [{ id: "S-R1-01", title: "Coverage is shown", verdict: "pass" }],
      agents: [{ who: "Tester · S-R1-02", doing: "pw click e14", since: 1, model: "m" }],
      activity: [{ at: 2, tone: "green", text: "S-R1-01 passed" }],
    };
    expect(reportStatus(b.id, { stage: "Building", stages, live })).toBe(true);
    expect(getBuild(b.id)!.live).toMatchObject(live);
    // A report without it keeps what was there.
    expect(reportStatus(b.id, { stage: "Building", stages })).toBe(true);
    expect(getBuild(b.id)!.live.cells).toHaveLength(1);
    expect(reportStatus(9999, { stage: "Triage" })).toBe(false);
  });

  it("publishes the app when the factory succeeds, and only to its owner", () => {
    const b = queueBuild("a@example.com", { name: "Permit checker", prd });
    takeNextBuild();
    const manifest = { name: "Permit checker", checks: { total: 40, passed: 40 }, embed: { height: 640 } };
    const art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" /></svg>';
    expect(finishBuild(b.id, { ok: true, manifest, widget_html: widget, art_svg: art })).toBe(true);
    expect(saveEvidence(b.id, "<html>evidence</html>")).toBe(true);

    const done = getBuild(b.id, "a@example.com")!;
    expect(done).toMatchObject({ status: "done", stage: "Done", manifest, has_evidence: true, has_art: true });
    expect(artSvg("a@example.com", b.id)).toBe(art);
    expect(artSvg("someone-else@example.com", b.id)).toBeNull();
    expect(widgetHtml("a@example.com", b.id)).toBe(widget);
    expect(evidenceHtml("a@example.com", b.id)).toBe("<html>evidence</html>");
    expect(widgetHtml("someone-else@example.com", b.id)).toBeNull();
    expect(getBuild(b.id, "someone-else@example.com")).toBeUndefined();
    expect(listBuilds("a@example.com").map((x) => x.id)).toEqual([b.id]);
    // A late status report does not reopen a finished build.
    expect(reportStatus(b.id, { stage: "Building" })).toBe(false);
  });

  it("records why a build was not published, and serves no app for it", () => {
    const b = queueBuild("a@example.com", { name: "Permit checker", prd });
    takeNextBuild();
    expect(finishBuild(b.id, { ok: false, reason: "held at review: 2 check(s) fail" })).toBe(true);
    expect(getBuild(b.id)).toMatchObject({ status: "failed", reason: "held at review: 2 check(s) fail" });
    expect(widgetHtml("a@example.com", b.id)).toBeNull();
  });

  it("can put a build back in the queue, without its earlier result", () => {
    const b = queueBuild("a@example.com", { name: "Permit checker", prd });
    expect(requeueBuild(b.id)).toBe(false); // already waiting
    takeNextBuild();
    finishBuild(b.id, { ok: true, manifest: { name: "Somebody else's app" }, widget_html: widget });
    expect(widgetHtml("a@example.com", b.id)).toBe(widget);

    expect(requeueBuild(b.id)).toBe(true);
    expect(getBuild(b.id)).toMatchObject({ status: "queued", manifest: null, stages: [], reason: "" });
    expect(widgetHtml("a@example.com", b.id)).toBeNull();
    // The factory gets the same PRD again.
    expect(takeNextBuild()).toMatchObject({ id: b.id, prd });
    expect(requeueBuild(9999)).toBe(false);
  });

  it("keeps what an app saves, per user", () => {
    const b = queueBuild("a@example.com", { name: "Permit checker", prd });
    expect(loadAppData("a@example.com", b.id, "rules")).toBeNull();
    expect(saveAppData("a@example.com", b.id, "rules", { "R-1": { maxHeight: 9.5 } })).toBe(true);
    expect(saveAppData("a@example.com", b.id, "rules", { "R-1": { maxHeight: 10 } })).toBe(true);
    expect(JSON.parse(loadAppData("a@example.com", b.id, "rules")!)).toEqual({ "R-1": { maxHeight: 10 } });
    // Someone else can neither read it nor write to an app that is not theirs.
    expect(loadAppData("b@example.com", b.id, "rules")).toBeNull();
    expect(saveAppData("b@example.com", b.id, "rules", 1)).toBe(false);
    deleteAppData("a@example.com", b.id, "rules");
    expect(loadAppData("a@example.com", b.id, "rules")).toBeNull();
  });

  it("knows the factory by its token", () => {
    const req = (auth?: string) =>
      new Request("http://x/api/factory/next", { headers: auth ? { authorization: auth } : {} });
    expect(isFactory(req("Bearer a-factory-token-for-the-tests"))).toBe(true);
    expect(isFactory(req("Bearer something-else"))).toBe(false);
    expect(isFactory(req())).toBe(false);
  });
});
