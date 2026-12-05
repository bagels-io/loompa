import { afterEach, describe, expect, it, vi } from "vitest";

// env() is read once per module load, so each case sets the environment and loads ai.ts afresh.
async function load(vars: Record<string, string>) {
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  vi.resetModules();
  return import("@/server/ai");
}

afterEach(() => vi.unstubAllEnvs());

describe("AI settings per step", () => {
  it("knows which models reason", async () => {
    const { reasons } = await load({});
    expect(reasons("gpt-5.4")).toBe(true);
    expect(reasons("gpt-5.4-mini")).toBe(true);
    expect(reasons("o4-mini")).toBe(true);
    expect(reasons("gpt-4.1-mini")).toBe(false);
    expect(reasons("gpt-4o-mini")).toBe(false);
  });

  it("sends the effort to a reasoning model", async () => {
    const { aiRequest } = await load({ IDEAS_MODEL: "gpt-5.4", IDEAS_EFFORT: "low" });
    expect(aiRequest("ideas")).toEqual({ model: "gpt-5.4", reasoning: { effort: "low" } });
  });

  it("never sends reasoning to a model that would reject it", async () => {
    const { aiRequest, aiSettings } = await load({ QUESTIONS_MODEL: "gpt-4.1-mini", QUESTIONS_EFFORT: "medium" });
    expect(aiRequest("questions")).toEqual({ model: "gpt-4.1-mini" });
    expect(aiSettings("questions").effort).toBe("");
  });

  it("leaves reasoning out when the effort is empty", async () => {
    const { aiRequest } = await load({ SPEC_MODEL: "gpt-5.4-mini", SPEC_EFFORT: "" });
    expect(aiRequest("spec")).toEqual({ model: "gpt-5.4-mini" });
  });

  it("keeps each step's settings apart", async () => {
    const { aiSettings } = await load({ IDEAS_IMAGE_DETAIL: "low", SPEC_MODEL: "gpt-5.4-mini" });
    expect(aiSettings("ideas").detail).toBe("low");
    expect(aiSettings("questions").detail).toBe("low");
    expect(aiSettings("spec").model).toBe("gpt-5.4-mini");
    expect(aiSettings("ideas").model).toBe("gpt-5.4");
    expect(aiSettings("questions").model).toBe("gpt-4.1-mini");
  });

  it("refuses an unknown effort at startup", async () => {
    const { aiSettings } = await load({ IDEAS_EFFORT: "extreme" });
    expect(() => aiSettings("ideas")).toThrow(/IDEAS_EFFORT/);
  });
});
