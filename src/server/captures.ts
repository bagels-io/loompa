// Screenshots sent by the Mac app. Images go to DATA_DIR/captures/<device>/<yyyy-mm-dd>/,
// one row each in `captures`.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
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
  const rel = path.join(/*turbopackIgnore: true*/ String(device.id), day, `${safeId}.${ext}`);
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

/** One timeline entry: the capture and, once it has run, what the AI saw in it. */
export type TimelineItem = Pick<
  Capture,
  "id" | "captured_at" | "display" | "width" | "height" | "app_name" | "window_title" | "mime"
> & {
  status: "pending" | "done" | "error" | "skipped";
  title: string;
  activity: string;
  category: string;
  details: string[];
  repetitive: boolean;
  sensitive: boolean;
  repetitive_reason: string;
  sensitive_reason: string;
};

export function timeline(userEmail: string, limit = 60): TimelineItem[] {
  type Row = Omit<TimelineItem, "status" | "details" | "repetitive" | "sensitive"> & {
    status: TimelineItem["status"] | null;
    details: string | null;
    repetitive: number | null;
    sensitive: number | null;
  };
  return all<Row>(
    `SELECT c.id, c.captured_at, c.display, c.width, c.height, c.app_name, c.window_title, c.mime,
            a.status, COALESCE(a.title, '') AS title, COALESCE(a.activity, '') AS activity,
            COALESCE(a.category, '') AS category, a.details, a.repetitive, a.sensitive,
            COALESCE(a.repetitive_reason, '') AS repetitive_reason, COALESCE(a.sensitive_reason, '') AS sensitive_reason
       FROM captures c LEFT JOIN capture_analyses a ON a.capture_id = c.id
      WHERE c.user_email = ? ORDER BY c.captured_at DESC LIMIT ?`,
    userEmail,
    limit,
  ).map((r) => ({
    ...r,
    status: r.status ?? "pending",
    details: parseDetails(r.details),
    repetitive: r.repetitive === 1,
    sensitive: r.sensitive === 1,
  }));
}

function parseDetails(s: string | null): string[] {
  try {
    const v: unknown = JSON.parse(s ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Deletes these screenshots (only the ones that belong to this user): image files and records.
 *  Returns how many were deleted. */
export function deleteCaptures(userEmail: string, ids: number[]): number {
  const root = capturesDir();
  let deleted = 0;
  for (const id of new Set(ids)) {
    const c = get<Pick<Capture, "file">>("SELECT file FROM captures WHERE id = ? AND user_email = ?", id, userEmail);
    if (!c) continue;
    run("DELETE FROM capture_analyses WHERE capture_id = ?", id);
    run("DELETE FROM captures WHERE id = ? AND user_email = ?", id, userEmail);
    const abs = path.resolve(/*turbopackIgnore: true*/ root, c.file);
    if (abs.startsWith(root + path.sep)) rmSync(abs, { force: true });
    deleted++;
  }
  return deleted;
}

/** A capture's image file, if it belongs to this user. */
export function captureFile(userEmail: string, id: number): { path: string; mime: string } | null {
  const c = get<Pick<Capture, "file" | "mime">>(
    "SELECT file, mime FROM captures WHERE id = ? AND user_email = ?",
    id,
    userEmail,
  );
  if (!c) return null;
  const root = capturesDir();
  const abs = path.resolve(/*turbopackIgnore: true*/ root, c.file);
  return abs.startsWith(root + path.sep) ? { path: abs, mime: c.mime } : null;
}

/** Screenshots the AI marked as repetitive work: the raw material for app ideas. */
export function repetitiveWork(userEmail: string, limit = 8) {
  const total =
    get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM captures c JOIN capture_analyses a ON a.capture_id = c.id
        WHERE c.user_email = ? AND a.status = 'done' AND a.repetitive = 1`,
      userEmail,
    )?.n ?? 0;
  const recent = all<{ id: number; captured_at: number; title: string; app: string; category: string }>(
    `SELECT c.id, c.captured_at, a.title, a.app, a.category FROM captures c
       JOIN capture_analyses a ON a.capture_id = c.id
      WHERE c.user_email = ? AND a.status = 'done' AND a.repetitive = 1
      ORDER BY c.captured_at DESC LIMIT ?`,
    userEmail,
    limit,
  );
  return { total, recent };
}
