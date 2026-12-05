// GATE=key: a shared team link, for a public deploy that only the team should use.
// Opening any page with ?key=<TEAM_KEY> sets a cookie holding a hash of the key; after that the
// browser is let in. The Mac app doesn't use this: it sends its device token (see src/proxy.ts).
import crypto from "node:crypto";

export const TEAM_COOKIE = "loompa_team";
/** Set by the gate on a request from someone without the team link: they can look, not change. */
export const VIEW_ONLY_HEADER = "x-loompa-view-only";
export const TEAM_COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest();

/** The cookie value for a key: a hex hash, so the key itself is never stored in the browser. */
export const teamCookieValue = (key: string) => sha256("loompa-team:" + key).toString("hex");

/** Constant-time check that `given` is the team key. An empty team key never matches. */
export function keyMatches(given: string | null | undefined, teamKey: string): boolean {
  if (!given || !teamKey) return false;
  return crypto.timingSafeEqual(sha256(given), sha256(teamKey));
}

/** Constant-time check of the cookie against the team key. */
export function cookieMatches(cookie: string | null | undefined, teamKey: string): boolean {
  if (!cookie || !teamKey) return false;
  return crypto.timingSafeEqual(sha256(cookie), sha256(teamCookieValue(teamKey)));
}
