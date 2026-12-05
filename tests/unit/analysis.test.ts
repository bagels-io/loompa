import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeCapture, kickAnalysis, MAX_DETAILS, nextToAnalyze, type Describer } from "@/server/analysis";
import { captureFile, deleteCaptures, saveCapture, timeline } from "@/server/captures";
import { get, openDb, useDb } from "@/server/db";
import { createDevice, deviceForToken } from "@/server/devices";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const USER = "k@example.com";

const fake = (over: object = {}): Describer =>
  vi.fn(async () => ({
    analysis: {
      title: "Checking a permit application",
      activity: "Comparing the site plan's setbacks with the zoning rules.",
      app: "Preview",
      category: "documents" as const,
      details: ["Permit 14-022.pdf", "Front setback: 5.5 m", "R-2 | 9.0 m | 40%", ...Array.from({ length: 20 }, (_, i) => `fact ${i}`)],
      repetitive: true,
      repetitive_reason: "The same check is done on every application.",
      sensitive: false,
      sensitive_reason: "",
      ...over,
    },
    model: "test-model",
    inputTokens: 1200,
    outputTokens: 80,
  }));

describe("screenshot analysis", () => {
  // env() is read once per process (each test file runs in its own), so set these first.
  const dir = mkdtempSync(path.join(os.tmpdir(), "loompa-analysis-"));
  process.env.DATA_DIR = dir;
  process.env.OPENAI_API_KEY = "test-key";
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  let device: NonNullable<ReturnType<typeof deviceForToken>>;
  const add = (id: string, at: string, mime = "image/png") =>
    saveCapture(
      device,
      { client_id: id, captured_at: at, app_name: "Preview", window_title: "Permit 14-022.pdf" },
      { mime, data: png },
    ).capture;

  beforeEach(() => {
    useDb(openDb(":memory:"));
    device = deviceForToken(createDevice(USER, {}).token)!;
  });

  it("describes a capture and shows it on the timeline", async () => {
    const c = add("one", "2026-12-05T10:00:00Z");
    expect(timeline(USER)[0]).toMatchObject({ id: c.id, status: "pending", title: "" });

    const describe = fake();
    expect(await analyzeCapture(c.id, describe)).toBe(true);
    expect(describe).toHaveBeenCalledOnce();
    const item = timeline(USER)[0];
    expect(item).toMatchObject({
      status: "done",
      title: "Checking a permit application",
      category: "documents",
      repetitive: true,
      repetitive_reason: "The same check is done on every application.",
      sensitive: false,
      sensitive_reason: "",
    });
    expect(item.details).toHaveLength(MAX_DETAILS); // the facts on screen, capped
    expect(item.details).toContain("R-2 | 9.0 m | 40%");
    expect(nextToAnalyze()).toBeNull();
  });

  it("works newest first, and skips image types the model can't read", async () => {
    const older = add("old", "2026-12-05T09:00:00Z");
    const newer = add("new", "2026-12-05T11:00:00Z");
    const heic = add("heic", "2026-12-05T08:00:00Z", "image/heic");
    expect(nextToAnalyze()).toBe(newer.id);

    const describe = fake();
    await kickAnalysis(describe);
    expect(describe).toHaveBeenCalledTimes(2);
    expect(timeline(USER).map((i) => [i.id, i.status])).toEqual([
      [newer.id, "done"],
      [older.id, "done"],
      [heic.id, "skipped"],
    ]);
  });

  it("retries a failure later, at most three times", async () => {
    const c = add("one", "2026-12-05T10:00:00Z");
    const broken: Describer = vi.fn(async () => {
      throw new Error("boom");
    });
    await analyzeCapture(c.id, broken);
    expect(timeline(USER)[0].status).toBe("error");
    expect(nextToAnalyze()).toBeNull(); // not straight away
    const later = Date.now() + 120_000;
    expect(nextToAnalyze(later)).toBe(c.id);
    await analyzeCapture(c.id, broken);
    await analyzeCapture(c.id, broken);
    expect(get<{ attempts: number }>("SELECT attempts FROM capture_analyses")?.attempts).toBe(3);
    expect(nextToAnalyze(Date.now() + 600_000)).toBeNull();
  });

  it("keeps the reason only when a screenshot is flagged", async () => {
    const c = add("flag", "2026-12-05T10:00:00Z");
    await analyzeCapture(
      c.id,
      fake({
        repetitive: false,
        repetitive_reason: "stray",
        sensitive: true,
        sensitive_reason: "A password field is filled in.",
      }),
    );
    expect(timeline(USER)[0]).toMatchObject({
      repetitive: false,
      repetitive_reason: "",
      sensitive: true,
      sensitive_reason: "A password field is filled in.",
    });
  });

  it("deletes screenshots, but only the owner's", async () => {
    const a = add("a", "2026-12-05T10:00:00Z");
    const b = add("b", "2026-12-05T10:01:00Z");
    await analyzeCapture(a.id, fake());
    const file = captureFile(USER, a.id)!.path;

    expect(deleteCaptures("someone-else@example.com", [a.id, b.id])).toBe(0);
    expect(timeline(USER)).toHaveLength(2);

    expect(deleteCaptures(USER, [a.id, a.id, 9999])).toBe(1);
    expect(timeline(USER).map((i) => i.id)).toEqual([b.id]);
    expect(captureFile(USER, a.id)).toBeNull();
    expect(get("SELECT 1 FROM capture_analyses WHERE capture_id = ?", a.id)).toBeUndefined();
    const { existsSync } = await import("node:fs");
    expect(existsSync(file)).toBe(false);
  });

  it("serves an image only to its owner", () => {
    const c = add("one", "2026-12-05T10:00:00Z");
    expect(captureFile(USER, c.id)).toMatchObject({ mime: "image/png" });
    expect(captureFile("someone@else.com", c.id)).toBeNull();
    expect(captureFile(USER, 9999)).toBeNull();
  });
});
