import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { CaptureError, capturesDir, recentCaptures, saveCapture } from "@/server/captures";
import { openDb, useDb } from "@/server/db";
import { createDevice, deviceForToken, listDevices, revokeDevice } from "@/server/devices";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const meta = (over: object = {}) => ({
  client_id: "A1B2",
  captured_at: "2026-12-05T10:00:00Z",
  display: 0,
  width: 1920,
  height: 1080,
  app_bundle: "com.apple.Safari",
  app_name: "Safari",
  window_title: "Inbox",
  ...over,
});

describe("devices and captures", () => {
  // env() is read once per process, so one folder serves every test here.
  const dir = mkdtempSync(path.join(os.tmpdir(), "loompa-"));
  process.env.DATA_DIR = dir;
  beforeEach(() => useDb(openDb(":memory:")));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("finds a device by its token, and not after it is revoked", () => {
    const { device, token } = createDevice("k@example.com", { name: "MacBook" });
    expect(token).toMatch(/^lmp_/);
    expect(deviceForToken(token)?.id).toBe(device.id);
    expect(deviceForToken("lmp_nope")).toBeNull();
    expect(deviceForToken(null)).toBeNull();
    expect(revokeDevice("other@example.com", device.id)).toBe(false);
    expect(revokeDevice("k@example.com", device.id)).toBe(true);
    expect(deviceForToken(token)).toBeNull();
    expect(listDevices("k@example.com")).toEqual([]);
  });

  it("stores a capture once per client_id", () => {
    const { token } = createDevice("k@example.com", {});
    const device = deviceForToken(token)!;
    const first = saveCapture(device, meta(), { mime: "image/jpeg", data: jpeg });
    expect(first.created).toBe(true);
    expect(first.capture.file).toBe(path.join(String(device.id), "2026-12-05", "A1B2.jpg"));
    const abs = path.join(capturesDir(), first.capture.file);
    expect(existsSync(abs) && readFileSync(abs).length).toBe(jpeg.length);

    const again = saveCapture(device, meta(), { mime: "image/jpeg", data: jpeg });
    expect(again).toEqual({ capture: first.capture, created: false });
    expect(recentCaptures("k@example.com").map((c) => c.window_title)).toEqual(["Inbox"]);
    expect(listDevices("k@example.com")[0]).toMatchObject({
      captures: 1,
      last_capture: Date.parse("2026-12-05T10:00:00Z"),
    });
  });

  it("refuses bad metadata and images", () => {
    const device = deviceForToken(createDevice("k@example.com", {}).token)!;
    expect(() => saveCapture(device, meta({ captured_at: "yesterday" }), { mime: "image/jpeg", data: jpeg })).toThrow(
      ZodError,
    );
    expect(() => saveCapture(device, { ...meta(), client_id: "" }, { mime: "image/jpeg", data: jpeg })).toThrow(
      ZodError,
    );
    expect(() => saveCapture(device, meta(), { mime: "text/plain", data: jpeg })).toThrow(CaptureError);
    expect(() => saveCapture(device, meta(), { mime: "image/jpeg", data: new Uint8Array() })).toThrow(CaptureError);
    expect(() =>
      saveCapture(device, meta({ client_id: "../../etc" }), { mime: "image/jpeg", data: jpeg }),
    ).not.toThrow();
    expect(recentCaptures("k@example.com")[0].file).not.toContain("..");
  });
});
