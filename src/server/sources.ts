// Data sources: the systems a built app may read through loompa (GET /api/apps/<id>/source?url=...).
// The app is internal: it reads the same pages and data the person used to read by hand, instead of
// them copying values across. Only the addresses named in the app's spec (## Data sources), copied to
// app_sources when it was built, are allowed. A request matches one when its origin and path are the
// same; the query (which record) may differ.
import { all, get } from "./db";

/** Largest answer passed on to an app. */
export const SOURCE_BYTES = 5_000_000;
const TIMEOUT_MS = 15_000;

export class SourceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const key = (u: URL) => `${u.origin}${u.pathname}`;

/** The app's allowed addresses, or [] when the app isn't this user's. */
export function appSources(email: string, buildId: number): { url: string; holds: string }[] {
  if (!get("SELECT 1 FROM builds WHERE id = ? AND user_email = ?", buildId, email)) return [];
  return all<{ url: string; holds: string }>("SELECT url, holds FROM app_sources WHERE build_id = ? ORDER BY url", buildId);
}

/** The address to read, when the app may read it. Throws a SourceError otherwise. */
export function allowedSource(email: string, buildId: number, raw: string | null): URL {
  let u: URL;
  try {
    u = new URL(raw ?? "");
  } catch {
    throw new SourceError("Give the address to read as ?url=", 400);
  }
  if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password)
    throw new SourceError("Only plain http and https addresses", 400);
  u.hash = "";
  const allowed = appSources(email, buildId).some((s) => {
    try {
      return key(new URL(s.url)) === key(u);
    } catch {
      return false;
    }
  });
  if (!allowed) throw new SourceError("This app may not read that address: it isn't in its spec's data sources", 403);
  return u;
}

/**
 * Reads an allowed address for the app: no cookies or sign-in of the person's are sent, redirects are
 * not followed (they could lead off the allowed address), and the answer is capped in size and time.
 */
export async function readSource(u: URL): Promise<{ body: ArrayBuffer; type: string; status: number }> {
  let res: Response;
  try {
    res = await fetch(u, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json,text/html,text/plain;q=0.9,*/*;q=0.5", "user-agent": "loompa-app-source" },
    });
  } catch (err) {
    const timeout = err instanceof Error && err.name === "TimeoutError";
    throw new SourceError(timeout ? "The source took too long to answer" : "The source couldn't be reached", 502);
  }
  if (res.status >= 300 && res.status < 400) throw new SourceError("The source answered with a redirect", 502);
  const length = Number(res.headers.get("content-length") ?? 0);
  if (length > SOURCE_BYTES) throw new SourceError("The source's answer is too big", 502);
  const body = await res.arrayBuffer();
  if (body.byteLength > SOURCE_BYTES) throw new SourceError("The source's answer is too big", 502);
  const type = res.headers.get("content-type") ?? "text/plain";
  return { body, type, status: res.status };
}
