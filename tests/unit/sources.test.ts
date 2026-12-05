import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queueBuild } from "@/server/builds";
import { openDb, run, useDb } from "@/server/db";
import { allowedSource, appSources, readSource, SourceError, SOURCE_BYTES } from "@/server/sources";

const USER = "k@example.com";

describe("data sources a built app may read", () => {
  let id = 0;
  beforeEach(() => {
    useDb(openDb(":memory:"));
    id = queueBuild(USER, { name: "Permit checker", blurb: "Checks permits.", prd: "## Problem\nA long enough PRD." }).id;
    run("INSERT INTO app_sources (build_id, url, holds) VALUES (?, ?, ?)", id, "http://city.test/demo/data.js", "Applications");
  });
  afterEach(() => vi.unstubAllGlobals());

  const denied = (email: string, url: string | null, status: number) => {
    try {
      allowedSource(email, id, url);
    } catch (err) {
      expect(err).toBeInstanceOf(SourceError);
      expect((err as SourceError).status).toBe(status);
      return;
    }
    throw new Error(`${url} was allowed`);
  };

  it("allows only the spec's addresses, for the app's owner; the query may differ", () => {
    expect(appSources(USER, id)).toEqual([{ url: "http://city.test/demo/data.js", holds: "Applications" }]);
    expect(allowedSource(USER, id, "http://city.test/demo/data.js?id=BP-1#x").href).toBe("http://city.test/demo/data.js?id=BP-1");
    denied(USER, "http://city.test/demo/other.js", 403);
    denied(USER, "http://city.test/demo/data.js/../secret", 403);
    denied(USER, "https://city.test/demo/data.js", 403);
    denied(USER, "http://evil.test/demo/data.js", 403);
    denied("someone@else.test", "http://city.test/demo/data.js", 403);
    denied(USER, "file:///etc/passwd", 400);
    denied(USER, "http://me:pw@city.test/demo/data.js", 400);
    denied(USER, null, 400);
  });

  it("passes the answer on, sending nothing of the person's, following no redirects", async () => {
    const fetch = vi.fn(async () => new Response('{"a":1}', { headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    const r = await readSource(new URL("http://city.test/demo/data.js"));
    expect(new TextDecoder().decode(r.body)).toBe('{"a":1}');
    expect(r.type).toBe("application/json");
    const init = fetch.mock.calls[0] as unknown as [URL, RequestInit];
    expect(init[1].redirect).toBe("manual");
    expect(init[1].headers).not.toHaveProperty("cookie");

    vi.stubGlobal("fetch", async () => new Response(null, { status: 302, headers: { location: "http://evil.test/" } }));
    await expect(readSource(new URL("http://city.test/demo/data.js"))).rejects.toThrow(/redirect/);
    vi.stubGlobal("fetch", async () => new Response("x".repeat(SOURCE_BYTES + 1)));
    await expect(readSource(new URL("http://city.test/demo/data.js"))).rejects.toThrow(/too big/);
  });
});
