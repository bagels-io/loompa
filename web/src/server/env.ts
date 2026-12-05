// Configuration from the environment, checked once with Zod: a typo or a missing
// value fails at startup with a clear message instead of somewhere deep in a request.
import path from "node:path";
import { z } from "zod";

const schema = z.object({
  DATA_DIR: z.string().default(""),
  APP_URL: z
    .url()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  GATE: z.enum(["sso", "none"]).default("none"),
  BAGELS_GATE_RESOLVE: z.string().default(""),
  BAGELS_GATE_CHECK_URL: z.url().default("https://sso.bagels.io/gate/check"),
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
