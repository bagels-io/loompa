// Screenshots sent by the Mac app. Images go to DATA_DIR/captures/<device>/<yyyy-mm-dd>/,
// one row each in `captures`.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { all, get, run } from "./db";
import type { Device } from "./devices";
import { dataDir } from "./env";

// Under the 10 MB a request body is buffered to by proxy.ts (Next's proxyClientMaxBodySize).
export const MAX_BYTES = 8 * 1024 * 1024;
const MIMES = { "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic" } as const;

export const CaptureMeta = z.object({
  client_id: z.string().trim().min(1).max(100),
  captured_at: z.iso.datetime({ offset: true }),
  display: z.number().int().min(0).max(32).default(0),
  width: z.number().int().min(0).max(20000).default(0),
  height: z.number().int().min(0).max(20000).default(0),
  app_bundle: z.string().max(300).default(""),
  app_name: z.string().max(300).default(""),
  window_title: z.string().max(1000).default(""),
});

export type Capture = {
  id: number;
  device_id: number;
  user_email: string;
  captured_at: number;
  received_at: number;
  display: number;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  file: string;
  app_bundle: string;
  app_name: string;
  window_title: string;
  client_id: string;
};

export const capturesDir = () => path.join(dataDir(), "captures");

export class CaptureError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/**
 * Stores one screenshot. Sending the same `client_id` again from the same device returns the
 * capture already stored, so the app can retry an upload whose answer it never got.
 */
export function saveCapture(
  device: Device,
  metaInput: unknown,
  image: { mime: string; data: Uint8Array },
): { capture: Capture; created: boolean } {
  const meta = CaptureMeta.parse(metaInput);
  const ext = MIMES[image.mime as keyof typeof MIMES];
  if (!ext) throw new CaptureError(`Unsupported image type ${image.mime || "(none)"}`, 415);
  if (!image.data.byteLength) throw new CaptureError("Empty image");
  if (image.data.byteLength > MAX_BYTES) throw new CaptureError("Image too large", 413);

  const existing = get<Capture>(
    "SELECT * FROM captures WHERE device_id = ? AND client_id = ?",
    device.id,
    meta.client_id,
  );
  if (existing) return { capture: existing, created: false };

  const capturedAt = Date.parse(meta.captured_at);
  const day = new Date(capturedAt).toISOString().slice(0, 10);
  const safeId = meta.client_id.replace(/[^A-Za-z0-9_-]/g, "_");
  const rel = path.join(String(device.id), day, `${safeId}.${ext}`);
  const abs = path.join(capturesDir(), rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, image.data);

  const r = run(
    `INSERT INTO captures (device_id, user_email, captured_at, received_at, display, width, height,
       bytes, mime, file, app_bundle, app_name, window_title, client_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    device.id,
    device.user_email,
    capturedAt,
    Date.now(),
    meta.display,
    meta.width,
    meta.height,
    image.data.byteLength,
    image.mime,
    rel,
    meta.app_bundle,
    meta.app_name,
    meta.window_title,
    meta.client_id,
  );
  return { capture: get<Capture>("SELECT * FROM captures WHERE id = ?", Number(r.lastInsertRowid))!, created: true };
}

export const recentCaptures = (userEmail: string, limit = 50) =>
  all<Capture>("SELECT * FROM captures WHERE user_email = ? ORDER BY captured_at DESC LIMIT ?", userEmail, limit);
