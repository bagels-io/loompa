import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

// GATE=key: anyone can look at the app; only the team link lets you change anything.
const KEY = "a-team-key-for-tests-only";
let proxy: (req: NextRequest) => Response;
let cookie: string;
let VIEW_ONLY: string;

beforeAll(async () => {
  vi.stubEnv("GATE", "key");
  vi.stubEnv("TEAM_KEY", KEY);
  vi.resetModules();
  ({ proxy } = await import("@/proxy"));
  const k = await import("@/server/team-key");
  cookie = `${k.TEAM_COOKIE}=${k.teamCookieValue(KEY)}`;
  VIEW_ONLY = k.VIEW_ONLY_HEADER;
});

const req = (path: string, method = "GET", headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, "https://loompa.test"), { method, headers });

/** The request header the gate passes on to the page, if it let the request through. */
const passed = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);

describe("the team gate", () => {
  it("lets anyone look at the app, marked view-only", () => {
    for (const path of ["/app", "/app/ideas", "/api/devices", "/api/captures/1/image"]) {
      const res = proxy(req(path));
      expect(res.status, path).toBe(200);
      expect(passed(res, VIEW_ONLY), path).toBe("1");
    }
  });

  it("refuses changes without the team link", () => {
    for (const [method, path] of [
      ["POST", "/api/discovery"],
      ["POST", "/api/devices"],
      ["DELETE", "/api/discovery"],
      ["PUT", "/api/apps/1/data/x"],
      ["POST", "/app"],
    ]) {
      expect(proxy(req(path, method)).status, `${method} ${path}`).toBe(401);
    }
  });

  it("lets the team change things, and never marks them view-only", () => {
    const res = proxy(req("/app", "GET", { cookie, [VIEW_ONLY]: "1" }));
    expect(res.status).toBe(200);
    expect(passed(res, VIEW_ONLY)).toBeNull();
    expect(proxy(req("/api/discovery", "POST", { cookie })).status).toBe(200);
  });

  it("ignores a view-only header sent by the browser", () => {
    expect(passed(proxy(req("/app", "GET", { [VIEW_ONLY]: "0" })), VIEW_ONLY)).toBe("1");
  });
});
