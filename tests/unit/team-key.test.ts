import { describe, expect, it } from "vitest";
import { cookieMatches, keyMatches, teamCookieValue } from "@/server/team-key";

const KEY = "correct-horse-battery-staple";

describe("team key", () => {
  it("matches only the exact key", () => {
    expect(keyMatches(KEY, KEY)).toBe(true);
    expect(keyMatches(KEY + "x", KEY)).toBe(false);
    expect(keyMatches("", KEY)).toBe(false);
    expect(keyMatches(null, KEY)).toBe(false);
  });

  it("never matches when no team key is set", () => {
    expect(keyMatches("", "")).toBe(false);
    expect(cookieMatches(teamCookieValue(""), "")).toBe(false);
  });

  it("keeps a hash in the cookie, not the key", () => {
    const v = teamCookieValue(KEY);
    expect(v).not.toContain(KEY);
    expect(cookieMatches(v, KEY)).toBe(true);
    expect(cookieMatches(v, "another-key-entirely")).toBe(false);
    expect(cookieMatches(KEY, KEY)).toBe(false);
  });
});
