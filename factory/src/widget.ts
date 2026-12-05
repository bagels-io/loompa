// Widget output: the built app as one self-contained HTML file that a host page (loompa's Apps section) shows in a
// sandboxed iframe. The factory tests the packed file itself, at widget size, under the same lock-down the host uses,
// so what is tested is what ships. No AI in this file.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { freePort, sh } from "./app.ts";
import { ROOT, cfg, exists, loadState, log, modelFor, read, readJson, readYaml, write, writeJson } from "./util.ts";
import type { Run } from "./util.ts";

// What the host must put on the iframe, and what the factory's test server sends. Scripts and forms only:
// no same-origin (so no cookies or storage, and no reach into the host page), no popups, no top navigation.
export const SANDBOX = "allow-scripts allow-forms";
// Nothing loads from anywhere: no network calls, no outside scripts, styles, fonts or images, no eval.
export const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'";
export const size = (): { width: number; height: number } => cfg.widget?.size ?? { width: 400, height: 640 };
// Locked: the widget runs sandboxed and can reach nothing. Open (`"lockdown": false` in factory.config.json): no
// sandbox, and the widget may keep data in the host's database through src/store.ts. The factory tests it either way
// the way the host will serve it.
export const locked = (): boolean => cfg.widget?.lockdown !== false;
// What the host puts on the iframe when the widget is open: it must be same-origin to reach its own saved data.
const OPEN_SANDBOX = "allow-scripts allow-forms allow-same-origin";

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf" };
// Tells the host how tall the content is, so the iframe can fit it: on every change of size, a few times in the
// first seconds (the host's listener may not be there yet), and whenever the host asks
// ({source: "softfac-host", type: "height?"}). Added by the packer, not by the builder.
const HEIGHT_REPORTER = `<script>(function(){var last=0;function tell(force){var h=Math.ceil(document.documentElement.scrollHeight);if(h===last&&!force)return;last=h;try{parent.postMessage({source:"softfac-widget",type:"height",height:h},"*")}catch(e){}}try{new ResizeObserver(function(){tell()}).observe(document.documentElement)}catch(e){}addEventListener("load",function(){tell(true)});addEventListener("message",function(e){if(e.data&&e.data.source==="softfac-host"&&e.data.type==="height?")tell(true)});var n=0,t=setInterval(function(){tell(true);if(++n>=8)clearInterval(t)},600);tell(true)})();</script>`;

/** Pack a built app into one HTML file: every local script, stylesheet and small asset inlined, plus the lock-down. */
export function packWidget(appDir: string): { html: string; notes: string[] } {
  const base = exists(path.join(appDir, "dist", "index.html")) ? path.join(appDir, "dist") : appDir;
  const notes: string[] = [];
  let html = read(path.join(base, "index.html"));
  const local = (ref: string, from = base) => {
    if (/^(?:[a-z]+:)?\/\//i.test(ref) || /^(data|blob):/i.test(ref)) return null;
    const clean = ref.split(/[?#]/)[0];
    const p = clean.startsWith("/") ? path.join(base, clean) : path.join(from, clean);
    return p.startsWith(base) && exists(p) && fs.statSync(p).isFile() ? p : null;
  };
  const dataUri = (p: string) => `data:${MIME[path.extname(p).toLowerCase()] ?? "application/octet-stream"};base64,${fs.readFileSync(p).toString("base64")}`;
  const cssWithAssets = (css: string, from: string) =>
    css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, _q, ref) => {
      const p = local(ref, from);
      return p ? `url("${dataUri(p)}")` : m;
    });

  html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, "");
  html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, (tag) => {
    const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
    const p = href ? local(href) : null;
    if (!p) {
      notes.push(`stylesheet not inlined: ${href}`);
      return "";
    }
    return `<style>${cssWithAssets(read(p), path.dirname(p)).replace(/<\/style/gi, "<\\/style")}</style>`;
  });
  html = html.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (_tag, a, src, b) => {
    const p = local(src);
    if (!p) {
      notes.push(`script not inlined: ${src}`);
      return "";
    }
    const type = /type=["']module["']/i.test(a + b) ? ' type="module"' : "";
    // A script's own text must not be able to end the tag or open an HTML comment.
    const code = read(p).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
    return `<script${type}>${code}</script>`;
  });
  html = html.replace(/<(img|source)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, (tag, _el, src) => {
    const p = local(src);
    return p ? tag.replace(src, dataUri(p)) : tag;
  });
  // A module script in <head> is deferred, so it still runs after the body exists once it is inline.
  if (locked()) {
    const meta = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => `${h}\n    ${meta}`) : `${meta}\n${html}`;
  }
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${HEIGHT_REPORTER}\n  </body>`) : html + HEIGHT_REPORTER;
  const left = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]);
  if (left.length) notes.push(`still points at files: ${[...new Set(left)].join(", ")}`);
  return { html, notes };
}

/** The host the app will run inside (the worker's --url, or SOFTFAC_HOST): where the app's own reads of other systems go. */
export const hostUrl = () => (process.env.SOFTFAC_HOST ?? "").replace(/\/+$/, "");

/** A read the test server doesn't answer itself (such as /demo/kestrel-falls/data.js) goes to the host, as it will in use. */
async function passOn(req: http.IncomingMessage, res: http.ServerResponse) {
  const host = hostUrl();
  if (locked() || !host || req.method !== "GET") return void res.writeHead(404).end();
  try {
    const r = await fetch(host + (req.url ?? "/"), { redirect: "follow", signal: AbortSignal.timeout(15_000) });
    const type = r.headers.get("content-type") ?? "application/octet-stream";
    res.writeHead(r.status, { "content-type": type, "cache-control": "no-store" }).end(Buffer.from(await r.arrayBuffer()));
  } catch {
    res.writeHead(502).end();
  }
}

/**
 * Serve one packed widget file the way the host will. Each tester gets its own address, /t/<name>/, and with it its
 * own saved data (/t/<name>/data/<key>), so one tester's changes never show up in another's app. Saved data lasts as
 * long as this server, which is one round of testing: every round starts empty.
 */
export async function serveWidget(file: string, port: number, sources: string[] = []): Promise<{ ok: boolean; url: string; stop: () => void; out: string }> {
  freePort(port);
  const stores = new Map<string, Map<string, string>>();
  const json = (res: http.ServerResponse, code: number, body = "{}") => res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(body);
  const server = http.createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    const p = u.pathname;
    // A data source, read for the app as the host does: only the request's listed addresses (same origin and path).
    if (/^(?:\/t\/[^/]+)?\/source$/.test(p)) {
      if (req.method !== "GET" || locked()) return void res.writeHead(404).end();
      return void readListedSource(u.searchParams.get("url"), sources).then(
        (r) => res.writeHead(r.status, { "content-type": r.type, "cache-control": "no-store" }).end(r.body),
        (e: Error) => json(res, /not listed/.test(e.message) ? 403 : 502, JSON.stringify({ error: e.message })),
      );
    }
    const m = /^(?:\/t\/([^/]+))?\/(?:data\/([^/]+))?$/.exec(p);
    if (!m) return void passOn(req, res);
    const [, ns = "", key] = m;
    if (key === undefined) {
      if (req.method !== "GET") return void res.writeHead(405).end();
      // "sandbox" in the header makes the page itself sandboxed, exactly as it is inside the host's iframe.
      const headers: Record<string, string> = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" };
      if (locked()) headers["content-security-policy"] = `sandbox ${SANDBOX}; ${CSP}`;
      return void res.writeHead(200, headers).end(fs.readFileSync(file));
    }
    if (locked()) return void res.writeHead(404).end(); // a locked widget has no saved data
    const store = stores.get(ns) ?? stores.set(ns, new Map()).get(ns)!;
    if (req.method === "GET") return store.has(key) ? json(res, 200, store.get(key)) : json(res, 404);
    if (req.method === "DELETE") return store.delete(key), json(res, 200);
    if (req.method !== "PUT") return json(res, 405);
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      try {
        store.set(key, JSON.stringify({ value: JSON.parse(body).value }));
        json(res, 200);
      } catch {
        json(res, 400);
      }
    });
  });
  const url = `http://127.0.0.1:${port}`;
  const stop = () => {
    server.close();
    server.closeAllConnections?.();
  };
  return new Promise((resolve) => {
    server.once("error", (e) => resolve({ ok: false, url, stop, out: String(e) }));
    server.listen(port, "127.0.0.1", () => resolve({ ok: true, url, stop, out: "" }));
  });
}

/** The addresses listed under "## Data sources" in a request (the host's spec), for the test server to allow. */
export function dataSources(seed: string): string[] {
  const section = /^##\s*Data sources\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(seed)?.[1] ?? "";
  const urls = (section.match(/\bhttps?:\/\/[^\s<>"'`)\]|]+/gi) ?? []).map((x) => x.replace(/[.,;:]+$/, ""));
  return [...new Set(urls)];
}

const sameSource = (a: URL, b: URL) => a.origin === b.origin && a.pathname === b.pathname;

async function readListedSource(raw: string | null, sources: string[]): Promise<{ status: number; type: string; body: Buffer }> {
  let u: URL;
  try {
    u = new URL(raw ?? "");
  } catch {
    throw new Error("not listed: give the address as ?url=");
  }
  const listed = sources.some((s) => {
    try {
      return sameSource(new URL(s), u);
    } catch {
      return false;
    }
  });
  if (!listed || !/^https?:$/.test(u.protocol)) throw new Error("not listed under Data sources");
  const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  if (r.status >= 300 && r.status < 400) throw new Error("The source answered with a redirect");
  const body = Buffer.from(await r.arrayBuffer());
  if (body.length > 5_000_000) throw new Error("The source's answer is too big");
  return { status: r.status, type: r.headers.get("content-type") ?? "text/plain", body };
}

/** Testers open the app at the size it is used at. The browser tool reads this file from the folder it is run in. */
export function setViewport(dir: string) {
  const { width, height } = size();
  writeJson(path.join(dir, ".playwright", "cli.config.json"), { browser: { contextOptions: { viewport: { width, height } } } });
}

// What a locked-down widget must not use. The browser refuses these anyway (sandbox and CSP); the scan says where.
const SCAN: [string, RegExp][] = [
  ["network call", /\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|EventSource|sendBeacon/],
  ["browser storage", /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|document\.cookie/],
  ["eval", /\beval\s*\(|new\s+Function\s*\(/],
  ["raw HTML from data", /\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\(/],
  ["outside address", /https?:\/\/(?!www\.w3\.org\/)[^\s"'`)]+/],
  ["popup or dialog", /\bwindow\.open\s*\(|\balert\s*\(|\bconfirm\s*\(|\bprompt\s*\(/],
];
/** Read the app's own source (not its packages) for things a widget must not use. */
export function scanSource(appDir: string): { kind: string; file: string; line: number; text: string }[] {
  const allowed = locked() ? new Set<string>() : new Set(["network call", "outside address"]);
  const hits: { kind: string; file: string; line: number; text: string }[] = [];
  const skip = new Set(["node_modules", "dist", "spec", ".factory", ".playwright-cli", ".git", "widget"]);
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (skip.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?|mjs|html|css)$/.test(e.name) && !/^(vite|eslint)\.config\./.test(e.name) && !["store.ts", "source.ts"].some((f) => path.relative(appDir, p) === path.join("src", f)))
        read(p).split("\n").forEach((text, i) => {
          for (const [kind, re] of SCAN) if (!allowed.has(kind) && re.test(text)) hits.push({ kind, file: path.relative(appDir, p), line: i + 1, text: text.trim().slice(0, 160) });
        });
    }
  };
  walk(appDir);
  return hits;
}

/** The name and one-line description the host shows on the card: from the spec's first heading and first line. */
function titleOf(run: Run, summary: string): { name: string; description: string } {
  const seed = read(run.seed);
  const state = loadState(run);
  const heading = /^#\s+(.+)$/m.exec(seed)?.[1].trim();
  const name = state.intake?.name ?? (heading && !/^goal$/i.test(heading) ? heading : null) ?? /<title>([^<]+)<\/title>/i.exec(read(path.join(run.dir, "widget", "widget.html")))?.[1] ?? run.id;
  const first = summary.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0];
  return { name, description: state.intake?.description ?? first };
}

/** Done: write the folder a host needs to show the widget (the file, a manifest, a preview, the evidence page). */
export async function publishWidget(run: Run): Promise<string | null> {
  const dir = path.join(run.dir, "widget");
  const file = path.join(dir, "widget.html");
  const state = loadState(run);
  if (!state.done || !exists(file)) return null;
  const spec = readYaml(run.req);
  const rvFile = path.join(run.dir, "review", "review.json");
  const rv = exists(rvFile) ? readJson(rvFile) : null;
  const split = exists(path.join(run.scenarios, "split.json")) ? readJson(path.join(run.scenarios, "split.json")) : null;
  const all: string[] = split?.all ?? state.passing ?? [];
  const titles: Record<string, string> = {};
  for (const sub of ["visible", "hidden"]) {
    const d = path.join(run.scenarios, sub);
    if (exists(d)) for (const f of fs.readdirSync(d).filter((f) => f.endsWith(".yaml"))) titles[f.replace(/\.yaml$/, "")] = readYaml(path.join(d, f)).title ?? "";
  }
  const ids = Object.keys(titles).length ? Object.keys(titles) : all;
  const worked = ids.filter((id) => /^worked example/i.test(titles[id] ?? ""));
  const passing = new Set<string>(state.passing ?? []);
  const { width, height } = size();

  // A picture of the widget at its size, for the host's card.
  const port = cfg.ports.test;
  const app = await serveWidget(file, port, dataSources(read(run.seed)));
  if (app.ok) {
    const session = `w-${run.id}`.replace(/[^A-Za-z0-9-]/g, "-");
    setViewport(dir);
    const pw = (args: string[]) => sh(path.join(ROOT, "bin", "pw"), args, dir, { env: { SOFTFAC_ROOT: ROOT, PW_SESSION: session }, timeoutMs: 60_000 });
    await pw(["open", app.url]);
    await pw(["screenshot", `--filename=${path.join(dir, "preview.png")}`]);
    await pw(["close"]);
    app.stop();
    fs.rmSync(path.join(dir, ".playwright"), { recursive: true, force: true });
    fs.rmSync(path.join(dir, ".playwright-cli"), { recursive: true, force: true });
  }
  if (exists(path.join(run.dir, "evidence.html"))) fs.copyFileSync(path.join(run.dir, "evidence.html"), path.join(dir, "evidence.html"));

  const t = titleOf(run, spec.summary ?? "");
  const scan = exists(path.join(dir, "scan.json")) ? readJson(path.join(dir, "scan.json")) : [];
  const manifest = {
    id: run.id,
    name: t.name,
    description: t.description,
    version: state.version ?? 1,
    built_at: new Date().toISOString(),
    entry: "widget.html",
    bytes: fs.statSync(file).size,
    preview: exists(path.join(dir, "preview.png")) ? "preview.png" : null,
    // The tile illustration, drawn for this app in the host's design language. Show it as an image, never inline.
    art: exists(path.join(dir, "art.svg")) ? "art.svg" : null,
    evidence: exists(path.join(dir, "evidence.html")) ? "evidence.html" : null,
    // How the host must show it. The factory tested the file under exactly this.
    embed: locked()
      ? { locked: true, sandbox: SANDBOX, csp: CSP, saved_data: null, width, height, min_width: 320, reports_height: true }
      : { locked: false, sandbox: OPEN_SANDBOX, csp: null, saved_data: "data/<key> next to the widget's own address: GET, PUT {value}, DELETE", width, height, min_width: 320, reports_height: true },
    uses_saved_data: !locked() && /["'`]data\//.test(read(file)),
    checks: { total: ids.length, passed: ids.filter((id) => passing.has(id)).length },
    acceptance: { total: worked.length, passed: worked.filter((id) => passing.has(id)).length },
    requirements: (spec.requirements ?? []).map((r: any) => ({ id: r.id, priority: r.priority, statement: r.statement })),
    review: rv ? { decision: rv.decision, by: rv.by, blocking: rv.findings.filter((f: any) => f.severity === "blocking").length, advice: rv.findings.filter((f: any) => f.severity === "advice").length, fix_kept: rv.fix?.kept ?? null } : null,
    scan: { forbidden_uses_found: scan.length, items: scan.slice(0, 20) },
    source: state.intake?.source ?? null,
    factory: "softFac",
    // Which tool and model did each job, as configured for this run ("claude-opus-5-5", "codex:gpt-5.4@low").
    models: { plan: modelFor("planner"), build: modelFor("builder"), test: modelFor("tester"), review: modelFor("reviewer") },
  };
  writeJson(path.join(dir, "manifest.json"), manifest);
  log(`Widget written to ${path.relative(process.cwd(), dir)} (${Math.round(manifest.bytes / 1024)} KB, ${manifest.checks.passed} of ${manifest.checks.total} checks pass)`);
  return dir;
}

/** Called when a version ships: keep the exact packed file that was tested, as the current widget and by version. */
export function keepWidget(run: Run, snapshot: string, version: number) {
  const packed = path.join(path.dirname(snapshot), "widget.html");
  if (!exists(packed)) return;
  const dir = path.join(run.dir, "widget");
  write(path.join(dir, "widget.html"), read(packed));
  write(path.join(dir, `v${version}.html`), read(packed));
  writeJson(path.join(dir, "scan.json"), scanSource(snapshot));
}
