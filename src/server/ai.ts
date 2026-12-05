// Which OpenAI model each bigger step uses, how much it reasons first, and how closely it looks at
// screenshots. Each can be changed in .env without a code change (see .env.example).
//
//   ideas      "Look for ideas" (discovery.ts): finds repeated work and proposes apps
//   questions  Finalize, first step (spec.ts): the questions, mostly pre-filled from the screenshots
//   spec       Finalize, second step (spec.ts): the spec the factory builds from, or follow-ups
//
// Screenshot descriptions have their own setting, ANALYSIS_MODEL (analysis.ts).
import type OpenAI from "openai";
import { env } from "./env";

export type AiStep = "ideas" | "questions" | "spec";
export type Effort = "none" | "minimal" | "low" | "medium" | "high";
export type Detail = "low" | "high" | "auto";

export type AiSettings = { model: string; effort: Effort | ""; detail: Detail };

/** Only reasoning models (gpt-5 family, o-series) take a reasoning effort; others reject it. */
export const reasons = (model: string) => /^(gpt-5|o\d)/.test(model);

export function aiSettings(step: AiStep): AiSettings {
  const e = env();
  const s = {
    ideas: { model: e.IDEAS_MODEL, effort: e.IDEAS_EFFORT, detail: e.IDEAS_IMAGE_DETAIL },
    questions: { model: e.QUESTIONS_MODEL, effort: e.QUESTIONS_EFFORT, detail: e.QUESTIONS_IMAGE_DETAIL },
    spec: { model: e.SPEC_MODEL, effort: e.SPEC_EFFORT, detail: e.SPEC_IMAGE_DETAIL },
  }[step];
  return { ...s, effort: reasons(s.model) ? s.effort : "" };
}

/** The request fields for a step: model, and reasoning when the model takes it. */
export function aiRequest(step: AiStep): { model: string; reasoning?: OpenAI.Reasoning } {
  const { model, effort } = aiSettings(step);
  return effort ? { model, reasoning: { effort } } : { model };
}
