// Builds: the hand-off to the software factory (softFac, https://github.com/HrxSrv/softFac).
// An approved idea becomes a queued build. The factory's worker, wherever it runs, asks for the next
// one (GET /api/factory/next), reports each stage as it works, and hands back the app as one HTML
// file with a manifest and an evidence page. Built apps keep their own data in app_data.
// The worker sends `Authorization: Bearer <FACTORY_TOKEN>`.
import crypto from "node:crypto";
import { z } from "zod";
import { all, get, run } from "./db";
import { env } from "./env";

export type Stage = { name: string; state: string; detail: string };
export type Checks = { total: number; passed: number; failed: number } | null;
/** The detail behind the stages: every check, what each working agent is doing, the latest events. */
export type Live = {
  round?: number | null;
  requirements?: number | null;
  started_at?: number | null;
  cells: { id: string; title: string; verdict: string }[];
  agents: { who: string; doing: string; since?: number | null; model: string }[];
  activity: { at: number; tone: string; text: string }[];
};

/** A build without its big columns (the app and the evidence page), for lists and the Factory panel. */
export type Build = {
  id: number;
  user_email: string;
  idea_id: number | null;
  name: string;
  blurb: string;
  status: "queued" | "building" | "done" | "failed";
  stage: string;
  stages: Stage[];
  checks: Checks;
  agents: string[];
  live: Live;
  reason: string;
  manifest: Manifest | null;
  has_evidence: boolean;
  has_art: boolean;
  created_at: number;
  updated_at: number;
};

/** What the factory says about the app it built. Only the parts loompa reads are typed. */
export type Manifest = {
  name?: string;
  description?: string;
  version?: number;
  bytes?: number;
  embed?: { width?: number; height?: number; locked?: boolean; sandbox?: string; csp?: string | null };
  checks?: { total: number; passed: number };
  acceptance?: { total: number; passed: number };
  review?: { decision?: string; blocking?: number; advice?: number } | null;
  uses_saved_data?: boolean;
  /** Which model did each job, as the factory names them: "claude-opus-5-5", "codex:gpt-5.4@low". */
  models?: { plan?: string; build?: string; test?: string; review?: string };
  /** Set instead of models when the app was not made by the factory, e.g. "hand, not the factory". */
  built_by?: string;
};

type Row = Omit<Build, "stages" | "checks" | "agents" | "live" | "manifest" | "has_evidence" | "has_art"> & {
  stages: string;
  checks: string;
  agents: string;
  live: string;
  manifest: string;
  has_evidence: number;
  has_art: number;
};

const COLUMNS = `id, user_email, idea_id, name, blurb, status, stage, stages, checks, agents, live, reason, manifest,
  evidence_html != '' AS has_evidence, art_svg != '' AS has_art, created_at, updated_at`;

function parse<T>(json: string, fallback: T): T {
  try {
    return json ? (JSON.parse(json) as T) : fallback;
  } catch {
    return fallback;
  }
}

const toBuild = (r: Row): Build => ({
  ...r,
  stages: parse<Stage[]>(r.stages, []),
  checks: parse<Checks>(r.checks, null),
  agents: parse<string[]>(r.agents, []),
  live: { cells: [], agents: [], activity: [], ...parse<Partial<Live>>(r.live, {}) },
  manifest: parse<Manifest | null>(r.manifest, null),
  has_evidence: !!r.has_evidence,
  has_art: !!r.has_art,
});

/** True when the request carries the factory's token. Off (always false) until FACTORY_TOKEN is set. */
export function isFactory(req: Request): boolean {
  const token = env().FACTORY_TOKEN;
  const given = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!token || !given) return false;
  const a = crypto.createHash("sha256").update(token).digest();
  const b = crypto.createHash("sha256").update(given).digest();
  return crypto.timingSafeEqual(a, b);
}

export const NewBuild = z.object({
  name: z.string().trim().min(1).max(80),
  blurb: z.string().trim().max(300).default(""),
  prd: z.string().trim().min(20).max(40_000),
  idea_id: z.number().int().positive().nullish(),
});

/** Queues a build for the factory. Call this when an idea is approved. */
export function queueBuild(email: string, input: unknown): Build {
  const b = NewBuild.parse(input);
  const now = Date.now();
  const r = run(
    "INSERT INTO builds (user_email, idea_id, name, blurb, prd, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    email,
    b.idea_id ?? null,
    b.name,
    b.blurb,
    b.prd,
    now,
    now,
  );
  return getBuild(Number(r.lastInsertRowid))!;
}

export function getBuild(id: number, email?: string): Build | undefined {
  const r = email
    ? get<Row>(`SELECT ${COLUMNS} FROM builds WHERE id = ? AND user_email = ?`, id, email)
    : get<Row>(`SELECT ${COLUMNS} FROM builds WHERE id = ?`, id);
  return r && toBuild(r);
}

/** A user's builds, newest first. */
export function listBuilds(email: string): Build[] {
  return all<Row>(
    `SELECT ${COLUMNS} FROM builds WHERE user_email = ? ORDER BY created_at DESC, id DESC LIMIT 50`,
    email,
  ).map(toBuild);
}

/** The oldest queued build, now marked as building: the job the factory's worker takes next. */
export function takeNextBuild(): { id: number; name: string; blurb: string; prd: string } | null {
  const b = get<{ id: number; name: string; blurb: string; prd: string }>(
    "SELECT id, name, blurb, prd FROM builds WHERE status = 'queued' ORDER BY created_at, id LIMIT 1",
  );
  if (!b) return null;
  const now = Date.now();
  const r = run(
    "UPDATE builds SET status = 'building', stage = 'Intake', updated_at = ? WHERE id = ? AND status = 'queued'",
    now,
    b.id,
  );
  return r.changes ? b : null;
}

const StageIn = z.object({
  name: z.string().max(40),
  state: z.string().max(20),
  detail: z.string().max(200).default(""),
});
const LiveIn = z.object({
  round: z.number().int().nullish(),
  requirements: z.number().int().nullish(),
  started_at: z.number().nullish(),
  cells: z
    .array(z.object({ id: z.string().max(40), title: z.string().max(140).default(""), verdict: z.string().max(20) }))
    .max(200)
    .default([]),
  agents: z
    .array(
      z.object({
        who: z.string().max(120),
        doing: z.string().max(200).default(""),
        since: z.number().nullish(),
        model: z.string().max(60).default(""),
      }),
    )
    .max(20)
    .default([]),
  activity: z
    .array(z.object({ at: z.number(), tone: z.string().max(12).default("gray"), text: z.string().max(200) }))
    .max(20)
    .default([]),
});
export const StatusReport = z.object({
  stage: z.string().max(40).default(""),
  stages: z.array(StageIn).max(12).default([]),
  checks: z
    .object({ total: z.number().int(), passed: z.number().int(), failed: z.number().int().default(0) })
    .nullish(),
  // Every agent at work: a big build (many testers and re-runs) can pass 20, so keep the first 20, not refuse it.
  agents: z.preprocess(
    (v) => (Array.isArray(v) ? v.slice(0, 20).map((a) => (typeof a === "string" ? a.slice(0, 120) : a)) : v),
    z.array(z.string().max(120)).max(20).default([]),
  ),
  live: LiveIn.nullish(),
});

/** The factory's report of where a build is. Ignored once the build has finished. */
export function reportStatus(id: number, input: unknown): boolean {
  const s = StatusReport.parse(input);
  const r = run(
    `UPDATE builds SET stage = ?, stages = ?, checks = ?, agents = ?, live = COALESCE(?, live), updated_at = ?
      WHERE id = ? AND status IN ('queued', 'building')`,
    s.stage,
    JSON.stringify(s.stages),
    JSON.stringify(s.checks ?? null),
    JSON.stringify(s.agents),
    s.live ? JSON.stringify(s.live) : null,
    Date.now(),
    id,
  );
  return r.changes > 0;
}

export const BuildResult = z.union([
  z.object({
    ok: z.literal(true),
    manifest: z.record(z.string(), z.unknown()),
    widget_html: z.string().min(50).max(5_000_000),
    art_svg: z.string().max(60_000).nullish(),
    evidence_html: z.string().max(20_000_000).nullish(),
    stages: z.array(StageIn).max(12).nullish(),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.string().max(1000).default("The factory did not finish."),
    evidence_html: z.string().max(20_000_000).nullish(),
    stages: z.array(StageIn).max(12).nullish(),
  }),
]);

/** The end of a build: the app and its manifest, or the reason it was not published. */
export function finishBuild(id: number, input: unknown): boolean {
  const res = BuildResult.parse(input);
  const now = Date.now();
  const stages = res.stages ? JSON.stringify(res.stages) : null;
  const r = res.ok
    ? run(
        `UPDATE builds SET status = 'done', stage = 'Done', stages = COALESCE(?, stages), agents = '[]', reason = '',
           manifest = ?, widget_html = ?, art_svg = COALESCE(?, art_svg), evidence_html = COALESCE(?, evidence_html),
           updated_at = ? WHERE id = ?`,
        stages,
        JSON.stringify(res.manifest),
        res.widget_html,
        res.art_svg?.trim().startsWith("<svg") ? res.art_svg.trim() : null,
        res.evidence_html ?? null,
        now,
        id,
      )
    : run(
        `UPDATE builds SET status = 'failed', stages = COALESCE(?, stages), agents = '[]', reason = ?,
           evidence_html = COALESCE(?, evidence_html), updated_at = ? WHERE id = ?`,
        stages,
        res.reason,
        res.evidence_html ?? null,
        now,
        id,
      );
  return r.changes > 0;
}

/**
 * Puts a build back in the queue without its result, to be built again from its PRD: after a failure,
 * after a wrong result, or when the worker that had it died and left it "building".
 */
export function requeueBuild(id: number): boolean {
  const r = run(
    `UPDATE builds SET status = 'queued', stage = '', stages = '[]', checks = 'null', agents = '[]', live = '{}', reason = '',
       manifest = '', widget_html = '', evidence_html = '', art_svg = '', updated_at = ?
      WHERE id = ? AND status != 'queued'`,
    Date.now(),
    id,
  );
  return r.changes > 0;
}

/** The evidence page, sent on its own because it is large (every check's screenshot is in it). */
export function saveEvidence(id: number, html: string): boolean {
  return run("UPDATE builds SET evidence_html = ?, updated_at = ? WHERE id = ?", html, Date.now(), id).changes > 0;
}

/** The built app's HTML, for its owner. */
export function widgetHtml(email: string, id: number): string | null {
  const r = get<{ widget_html: string }>(
    "SELECT widget_html FROM builds WHERE id = ? AND user_email = ? AND status = 'done'",
    id,
    email,
  );
  return r?.widget_html || null;
}

/** The app's tile illustration (SVG the factory drew), for its owner. */
export function artSvg(email: string, id: number): string | null {
  const r = get<{ art_svg: string }>("SELECT art_svg FROM builds WHERE id = ? AND user_email = ?", id, email);
  return r?.art_svg || null;
}

export function evidenceHtml(email: string, id: number): string | null {
  const r = get<{ evidence_html: string }>(
    "SELECT evidence_html FROM builds WHERE id = ? AND user_email = ?",
    id,
    email,
  );
  return r?.evidence_html || null;
}

// ---- What a built app has saved ----

export const DataKey = z.string().regex(/^[A-Za-z0-9._-]{1,100}$/);
const owns = (email: string, id: number) => !!get("SELECT 1 FROM builds WHERE id = ? AND user_email = ?", id, email);

/** The saved value as JSON text, or null when nothing is saved (or the app is not this user's). */
export function loadAppData(email: string, id: number, key: string): string | null {
  const r = get<{ value: string }>(
    "SELECT value FROM app_data WHERE build_id = ? AND user_email = ? AND key = ?",
    id,
    email,
    key,
  );
  return r?.value ?? null;
}

export function saveAppData(email: string, id: number, key: string, value: unknown): boolean {
  if (!owns(email, id)) return false;
  const json = JSON.stringify(value ?? null);
  if (json.length > 500_000) return false;
  run(
    `INSERT INTO app_data (build_id, user_email, key, value, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (build_id, user_email, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    id,
    email,
    key,
    json,
    Date.now(),
  );
  return true;
}

export function deleteAppData(email: string, id: number, key: string) {
  run("DELETE FROM app_data WHERE build_id = ? AND user_email = ? AND key = ?", id, email, key);
}
