// Login. With GATE=sso every page and API route needs a bagels.io SSO sign-in; with GATE=key a
// shared team link (?key=TEAM_KEY, then a cookie); with GATE=none (the default, and what tests
// use) everything is open.
// The signed-in user reaches pages and routes as request headers: see src/server/user.ts.
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/server/env";
import { checkGate, gateLoginUrl } from "@/server/gate";
import { TEAM_COOKIE, TEAM_COOKIE_MAX_AGE, cookieMatches, keyMatches, teamCookieValue } from "@/server/team-key";

const DEVICE_ROUTES = new Set(["/api/captures", "/api/device"]);

/** The demo pages' folder: plain files from public/demo/. */
export const isDemo = (pathname: string) => pathname.startsWith("/demo/") && !pathname.includes("..");

export async function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  // Never trust these from the outside: only the gate sets them.
  for (const h of ["x-auth-user", "x-auth-name"]) headers.delete(h);
  const gate = env().GATE;
  if (gate === "none") return NextResponse.next({ request: { headers } });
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
  if (gate === "key") return teamKeyGate(req, headers);

  const pathAndQuery = req.nextUrl.pathname + req.nextUrl.search;
  const publicUrl = new URL(pathAndQuery, env().APP_URL ?? req.nextUrl.origin).toString();
  const r = await checkGate(req.headers.get("cookie"), publicUrl);
  if (r.status === 200 && r.user?.email) {
    headers.set("x-auth-user", r.user.email);
    headers.set("x-auth-name", r.user.name);
    return NextResponse.next({ request: { headers } });
  }
  const isApi = req.nextUrl.pathname.startsWith("/api/");
  if (r.status === 401 || r.status === 200) {
    if (isApi) return NextResponse.json({ error: "Not signed in. Reload the page." }, { status: 401 });
    return NextResponse.redirect(gateLoginUrl(publicUrl), 302);
  }
  if (r.status === 403) return new NextResponse("You don't have access to this app.", { status: 403 });
  console.error(`SSO gate: unexpected response ${r.status}`);
  return new NextResponse("Could not reach the login server. Please try again.", { status: 502 });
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
  // The landing page is public; the app behind it is not.
  // The landing and team pages are public.
  if (req.nextUrl.pathname === "/" || req.nextUrl.pathname === "/team")
    return NextResponse.next({ request: { headers } });
  if (cookieMatches(req.cookies.get(TEAM_COOKIE)?.value, teamKey)) return NextResponse.next({ request: { headers } });
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Open the team link first." }, { status: 401 });
  }
  return new NextResponse("This is the loompa team app. Open the link your team shared with you.", {
    status: 401,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  // Static assets, the landing page's icon and the health check (deploy.sh calls /up) skip the gate.
  matcher: ["/((?!_next/static|_next/image|favicon.png|apple-icon.png|icon.png|team/|up$).*)"],
};
