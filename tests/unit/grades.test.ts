import { describe, expect, it } from "vitest";
import { confidenceGrade, effortGrade, impactGrade, isQuickWin, rank } from "@/lib/grades";

describe("idea grades", () => {
  it("grades impact by hours saved a month", () => {
    expect([0.5, 1, 3, 8, 20, 50].map((h) => impactGrade(h).score)).toEqual([1, 2, 3, 4, 5, 5]);
    expect(impactGrade(0.5).why).toBe("30 min a month back.");
    expect(impactGrade(21.66).why).toBe("21.7 h a month back.");
  });

  it("grades effort and confidence from their levels", () => {
    expect(effortGrade("low")).toEqual({ score: 1, why: "A small tool with one job." });
    expect(effortGrade("high").score).toBe(5);
    expect(confidenceGrade("medium", 4)).toEqual({ score: 3, why: "Seen 4 times; medium confidence." });
    expect(confidenceGrade("high").why).toBe("Seen in your screenshots; high confidence.");
  });

  it("puts the most benefit for the least work first", () => {
    const ideas = [
      { name: "big and hard", hours_per_month: 30, complexity: "high" as const },
      { name: "quick win", hours_per_month: 10, complexity: "low" as const },
      { name: "small", hours_per_month: 2, complexity: "low" as const },
    ];
    expect(rank(ideas).map((i) => i.name)).toEqual(["quick win", "small", "big and hard"]);
    expect(isQuickWin(4, 1)).toBe(true);
    expect(isQuickWin(2, 1)).toBe(false);
  });
});
