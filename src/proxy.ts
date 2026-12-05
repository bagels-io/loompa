// Who can open the app. GATE=key: anyone can look at it (pages and reads), but only someone who
// opened the shared team link (?key=TEAM_KEY, then a cookie) can change anything: delete, connect a
// computer, look for ideas, build. GATE=none (the default, and what tests use): everything is open.
// There are no accounts: see src/server/user.ts.
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/server/env";
import {
  TEAM_COOKIE,
  TEAM_COOKIE_MAX_AGE,
  VIEW_ONLY_HEADER,
  cookieMatches,
  keyMatches,
  teamCookieValue,
} from "@/server/team-key";

const DEVICE_ROUTES = new Set(["/api/captures", "/api/device"]);

/** The demo pages' folder: plain files from public/demo/. */
export const isDemo = (pathname: string) => pathname.startsWith("/demo/") && !pathname.includes("..");

export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  // Only the gate says who is view-only, never the browser.
  headers.delete(VIEW_ONLY_HEADER);
  if (env().GATE === "none") return NextResponse.next({ request: { headers } });
  // The demo's made-up city pages (public/demo/) are public: nothing in them is private, and
  // loompa's own server reads them when they're given as sources while finalizing an idea.
  if (isDemo(req.nextUrl.pathname)) return NextResponse.next({ request: { headers } });
  // The Mac app has no login cookie: it sends a device token, which these routes check themselves.
  if (DEVICE_ROUTES.has(req.nextUrl.pathname) && /^Bearer\s/i.test(req.headers.get("authorization") ?? "")) {
    return NextResponse.next({ request: { headers } });
  }
  // The factory's worker has no login cookie either: it sends FACTORY_TOKEN, which those routes check.
  if (req.nextUrl.pathname.startsWith("/api/factory/") && /^Bearer\s/i.test(req.headers.get("authorization") ?? "")) {
    return NextResponse.next({ request: { headers } });
  }
  return teamKeyGate(req, headers);
}

function teamKeyGate(req: NextRequest, headers: Headers) {
  const teamKey = env().TEAM_KEY;
  const given = req.nextUrl.searchParams.get("key");
  if (given !== null) {
    // Drop the key from the address bar (and from anything the page links to) either way.
    // A team link to the landing page goes on to the app.
    const to = req.nextUrl.pathname === "/" ? "/app" : req.nextUrl.pathname;
    const clean = new URL(to, env().APP_URL ?? req.nextUrl.origin);
    req.nextUrl.searchParams.forEach((v, k) => k !== "key" && clean.searchParams.append(k, v));
    const res = NextResponse.redirect(clean, 302);
    if (keyMatches(given, teamKey)) {
      res.cookies.set(TEAM_COOKIE, teamCookieValue(teamKey), {
        httpOnly: true,
        sameSite: "lax",
        secure: clean.protocol === "https:",
        path: "/",
        maxAge: TEAM_COOKIE_MAX_AGE,
      });
    }
    return res;
  }
  // The landing and team pages are public.
  if (req.nextUrl.pathname === "/" || req.nextUrl.pathname === "/team")
    return NextResponse.next({ request: { headers } });
  if (cookieMatches(req.cookies.get(TEAM_COOKIE)?.value, teamKey)) return NextResponse.next({ request: { headers } });
  // Without the team link the app is view-only: reading is fine (every GET route only reads), and
  // anything that changes data or spends money (POST, PUT, PATCH, DELETE) needs the link.
  if (req.method === "GET" || req.method === "HEAD") {
    headers.set(VIEW_ONLY_HEADER, "1");
    return NextResponse.next({ request: { headers } });
  }
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "View only. Open the team link to make changes." }, { status: 401 });
  }
  return new NextResponse("View only. Open the link your team shared with you to make changes.", {
    status: 401,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  // Static assets, the landing page's icon and the health check (deploy.sh calls /up) skip the check.
  matcher: ["/((?!_next/static|_next/image|favicon.png|apple-icon.png|icon.png|pitch.mp4|landing/|team/|up$).*)"],
};
