import { describe, expect, it } from "vitest";
import { madeBy, modelName } from "@/lib/models";

describe("model names", () => {
  it("names the factory's models for people", () => {
    expect(modelName("claude-opus-5-5")).toBe("Claude Opus 5.5");
    expect(modelName("claude:claude-sonnet-5-5")).toBe("Claude Sonnet 5.5");
    expect(modelName("codex:gpt-5.4@low")).toBe("OpenAI GPT-5.4");
    expect(modelName("agy:gemini-4-neon-high")).toBe("gemini-4-neon-high");
  });

  it("says who built and tested an app", () => {
    expect(madeBy({ models: { build: "codex:gpt-5.4", test: "claude-opus-5-5" } })).toBe(
      "Built by OpenAI GPT-5.4 · tested by Claude Opus 5.5",
    );
    expect(madeBy({ models: { build: "claude-opus-5-5", test: "claude-opus-5-5" } })).toBe(
      "Built and tested by Claude Opus 5.5",
    );
    expect(madeBy({ built_by: "hand, not the factory" })).toBe("Built by hand");
    expect(madeBy(null)).toBe("");
  });
});
