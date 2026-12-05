// Configuration from the environment, checked once with Zod: a typo or a missing
// value fails at startup with a clear message instead of somewhere deep in a request.
import path from "node:path";
import { z } from "zod";

const Effort = z.enum(["", "none", "minimal", "low", "medium", "high"]);
const Detail = z.enum(["low", "high", "auto"]);

const schema = z
  .object({
    DATA_DIR: z.string().default(""),
    APP_URL: z
      .url()
      .optional()
      .or(z.literal("").transform(() => undefined)),
    // sso: bagels.io sign-in. key: a shared team link (TEAM_KEY, see src/server/team-key.ts). none: open.
    GATE: z.enum(["sso", "key", "none"]).default("none"),
    TEAM_KEY: z.string().default(""),
    // AI descriptions of screenshots (src/server/analysis.ts). Off when there is no key.
    OPENAI_API_KEY: z.string().default(""),
    ANALYSIS_MODEL: z.string().default("gpt-5.4-mini"),
    // The bigger steps (src/server/ai.ts): model, reasoning effort ("" for none) and screenshot detail.
    // Timed on prod's data (2026-12-05): ideas 84 s → 37 s, questions 13 s → 12 s, spec 100 s → 17 s
    // against gpt-5.4 at medium reasoning and full-detail images for all three, with ideas, questions
    // and specs as good. The screenshots are already described in text, so low detail is enough.
    IDEAS_MODEL: z.string().default("gpt-5.4"),
    IDEAS_EFFORT: Effort.default("low"),
    IDEAS_IMAGE_DETAIL: Detail.default("low"),
    QUESTIONS_MODEL: z.string().default("gpt-4.1-mini"),
    QUESTIONS_EFFORT: Effort.default(""),
    QUESTIONS_IMAGE_DETAIL: Detail.default("low"),
    SPEC_MODEL: z.string().default("gpt-5.4-mini"),
    SPEC_EFFORT: Effort.default("low"),
    SPEC_IMAGE_DETAIL: Detail.default("low"),
    // The software factory's worker sends this as a bearer token (src/server/builds.ts). Off when empty.
    FACTORY_TOKEN: z.string().default(""),
    BAGELS_GATE_RESOLVE: z.string().default(""),
    BAGELS_GATE_CHECK_URL: z.url().default("https://sso.bagels.io/gate/check"),
  })
  .refine((e) => e.GATE !== "key" || e.TEAM_KEY.length >= 16, {
    message: "GATE=key needs TEAM_KEY of at least 16 characters",
    path: ["TEAM_KEY"],
  });

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) throw new Error(`Bad environment:\n${z.prettifyError(parsed.error)}`);
  return (cached = parsed.data);
}

/** Where the database lives: DATA_DIR, or ./data in the project. */
export const dataDir = () => path.resolve(env().DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data"));
