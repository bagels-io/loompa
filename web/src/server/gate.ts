// bagels.io SSO gate client, a TypeScript copy of single-sign-on/client/gate.mjs
// (by way of domain-watcher). Used by src/proxy.ts when GATE=sso.
//
// nginx gates the site too (`gate: sso` in bagels-io/infra); this is the app's own check,
// so the app stays locked even if the nginx include goes missing. It forwards the visitor's
// bagels_gate cookie to sso.bagels.io/gate/check and caches a yes for a minute.
//
// Env: BAGELS_GATE_CHECK_URL (default https://sso.bagels.io/gate/check), BAGELS_GATE_RESOLVE
// (an IP to reach SSO at, e.g. 127.0.0.1 on bagels-prod, where SSO runs on the same server).
import https from "node:https";
import crypto from "node:crypto";
import { env } from "./env";

export interface GateUser {
  email: string;
  name: string;
  id: string;
  roles: string;
}
/** status: 200 (user set), 401 (send to gateLoginUrl), 403, or 0 (SSO unreachable) / other */
export type GateResult = { status: number; user: GateUser | null };

const cache = new Map<string, { user: GateUser; at: number }>();

export function gateToken(cookieHeader: string | null | undefined): string | null {
  const m = /(?:^|;\s*)bagels_gate=([A-Za-z0-9]{48})(?:;|$)/.exec(cookieHeader || "");
  return m ? m[1] : null;
}

export function gateLoginUrl(url: string): string {
  return "https://sso.bagels.io/gate/start?rd=" + encodeURIComponent(url);
}

function request(
  checkUrl: string,
  headers: Record<string, string>,
): Promise<{ status: number; headers: Record<string, unknown> }> {
  const u = new URL(checkUrl);
  const ip = env().BAGELS_GATE_RESOLVE;
  return new Promise((resolve) => {
    const req = https.request(
      {
        host: u.hostname,
        port: u.port || 443,
        servername: u.hostname,
        path: u.pathname + u.search,
        headers,
        timeout: 5000,
        ...(ip
          ? {
              lookup: ((_h: string, opts: { all?: boolean }, cb: (...a: unknown[]) => void) =>
                opts && opts.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4)) as never,
            }
          : {}),
      },
      (res) => {
        res.resume();
        resolve({ status: res.statusCode || 0, headers: res.headers });
      },
    );
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve({ status: 0, headers: {} }));
    req.end();
  });
}

export async function checkGate(cookie: string | null | undefined, url: string): Promise<GateResult> {
  const token = gateToken(cookie);
  if (!token) return { status: 401, user: null };
  const host = new URL(url).hostname.toLowerCase();
  const key = crypto
    .createHash("sha256")
    .update(token + "|" + host)
    .digest("hex");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return { status: 200, user: hit.user };

  const res = await request(env().BAGELS_GATE_CHECK_URL, {
    Cookie: "bagels_gate=" + token,
    "X-Original-URL": url,
  });
  if (res.status !== 200) return { status: res.status, user: null };
  const user: GateUser = {
    email: String(res.headers["x-auth-user"] || ""),
    name: String(res.headers["x-auth-name"] || ""),
    id: String(res.headers["x-auth-id"] || ""),
    roles: String(res.headers["x-auth-roles"] || ""),
  };
  if (cache.size > 1000) cache.clear();
  cache.set(key, { user, at: Date.now() });
  return { status: 200, user };
}

/** Test hook: pretend SSO said yes for this token a moment ago. */
export function primeGateCache(token: string, host: string, user: GateUser, at = Date.now()): void {
  cache.set(
    crypto
      .createHash("sha256")
      .update(token + "|" + host)
      .digest("hex"),
    { user, at },
  );
}
