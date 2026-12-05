// Devices: Macs running the loompa app. Each gets a random token when it is connected; the app
// sends it as `Authorization: Bearer <token>`. Only a hash of the token is stored.
import crypto from "node:crypto";
import { z } from "zod";
import { all, get, run } from "./db";

export type Device = {
  id: number;
  user_email: string;
  name: string;
  created_at: number;
  last_seen_at: number | null;
  revoked_at: number | null;
};

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export const NewDevice = z.object({
  name: z.string().trim().max(100).default(""),
});

/** Makes a device for this user. The token is returned once and never again. */
export function createDevice(userEmail: string, input: unknown): { device: Device; token: string } {
  const { name } = NewDevice.parse(input ?? {});
  const token = "lmp_" + crypto.randomBytes(32).toString("base64url");
  const r = run(
    "INSERT INTO devices (user_email, name, token_hash, created_at) VALUES (?, ?, ?, ?)",
    userEmail,
    name,
    hash(token),
    Date.now(),
  );
  const device = get<Device>(
    "SELECT id, user_email, name, created_at, last_seen_at, revoked_at FROM devices WHERE id = ?",
    Number(r.lastInsertRowid),
  )!;
  return { device, token };
}

/** The live device a bearer token belongs to, or null. Marks it as seen. */
export function deviceForToken(token: string | null | undefined): Device | null {
  if (!token) return null;
  const d = get<Device>(
    "SELECT id, user_email, name, created_at, last_seen_at, revoked_at FROM devices WHERE token_hash = ? AND revoked_at IS NULL",
    hash(token),
  );
  if (!d) return null;
  run("UPDATE devices SET last_seen_at = ? WHERE id = ?", Date.now(), d.id);
  return d;
}

/** `Authorization: Bearer <token>` → the token. */
export function bearer(req: Request): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

export const listDevices = (userEmail: string) =>
  all<Device & { captures: number; last_capture: number | null }>(
    `SELECT d.id, d.user_email, d.name, d.created_at, d.last_seen_at, d.revoked_at,
            (SELECT COUNT(*) FROM captures c WHERE c.device_id = d.id) AS captures,
            (SELECT MAX(captured_at) FROM captures c WHERE c.device_id = d.id) AS last_capture
       FROM devices d WHERE d.user_email = ? AND d.revoked_at IS NULL ORDER BY d.id DESC`,
    userEmail,
  );

export function revokeDevice(userEmail: string, id: number): boolean {
  return (
    run(
      "UPDATE devices SET revoked_at = ? WHERE id = ? AND user_email = ? AND revoked_at IS NULL",
      Date.now(),
      id,
      userEmail,
    ).changes > 0
  );
}

export const DeviceName = z.object({ name: z.string().trim().min(1).max(60) });

/** Renames one of this user's connected computers. */
export function renameDevice(userEmail: string, id: number, input: unknown): boolean {
  const { name } = DeviceName.parse(input);
  return (
    run("UPDATE devices SET name = ? WHERE id = ? AND user_email = ? AND revoked_at IS NULL", name, id, userEmail)
      .changes > 0
  );
}
