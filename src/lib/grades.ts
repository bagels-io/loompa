// Grades for an idea card, worked out from what discovery already estimates (hours saved, how complex
// the app is, how sure it is), so the same idea always gets the same grades. Each is 1 to 5 with a
// one-line reason. Used by src/components/ideas-panel.tsx.

type Level = "low" | "medium" | "high";
export type Graded = { score: number; why: string };

const LEVEL: Record<Level, number> = { low: 1, medium: 3, high: 5 };

/** Benefit: hours a month it could save. */
export function impactGrade(hoursPerMonth: number): Graded {
  const h = Math.max(0, hoursPerMonth);
  const score = h >= 20 ? 5 : h >= 8 ? 4 : h >= 3 ? 3 : h >= 1 ? 2 : 1;
  const amount = h < 1 ? `${Math.round(h * 60)} min` : `${Math.round(h * 10) / 10} h`;
  return { score, why: `${amount} a month back.` };
}

/** Effort: how much there is to build. More faces, more work. */
export function effortGrade(complexity: Level): Graded {
  const why = {
    low: "A small tool with one job.",
    medium: "A few screens or steps to build.",
    high: "Many parts, or ties into other systems.",
  }[complexity];
  return { score: LEVEL[complexity], why };
}

/** Confidence: how sure loompa is that the need is real, from how often it saw the work. */
export function confidenceGrade(confidence: Level, timesSeen?: number): Graded {
  const seen = timesSeen ? `Seen ${timesSeen === 1 ? "once" : `${timesSeen} times`}` : "Seen in your screenshots";
  return { score: LEVEL[confidence], why: `${seen}; ${confidence} confidence.` };
}

/** Big benefit for little work: worth building first. */
export const isQuickWin = (impact: number, effort: number) => impact >= 3 && effort <= 1;

/** Best first: most benefit for the effort, then most hours saved. */
export function rank<T extends { hours_per_month: number; complexity: Level }>(ideas: T[]): T[] {
  const value = (i: T) => impactGrade(i.hours_per_month).score - effortGrade(i.complexity).score;
  return [...ideas].sort((a, b) => value(b) - value(a) || b.hours_per_month - a.hours_per_month);
}
