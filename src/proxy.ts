// Login. With GATE=sso every page and API route needs a bagels.io SSO sign-in;
// with GATE=none (the default, and what tests use) everything is open.
// The signed-in user reaches pages and routes as request headers: see src/server/user.ts.
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/server/env";
import { checkGate, gateLoginUrl } from "@/server/gate";

const DEVICE_ROUTES = new Set(["/api/captures", "/api/device"]);

export async function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  // Never trust these from the outside: only the gate sets them.
  for (const h of ["x-auth-user", "x-auth-name"]) headers.delete(h);
  if (env().GATE !== "sso") return NextResponse.next({ request: { headers } });
  // The Mac app has no SSO cookie: it sends a device token, which these routes check themselves.
  if (DEVICE_ROUTES.has(req.nextUrl.pathname) && /^Bearer\s/i.test(req.headers.get("authorization") ?? "")) {
    return NextResponse.next({ request: { headers } });
  }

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

export const config = {
  // Static assets and the health check (deploy.sh calls /up) skip the gate.
  matcher: ["/((?!_next/static|_next/image|favicon.svg|up$).*)"],
};
