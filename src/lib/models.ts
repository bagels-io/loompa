/**
 * A model as the factory names it, for people: "claude-opus-5-5" → "Claude Opus 5.5",
 * "codex:gpt-5.4@low" → "OpenAI GPT-5.4", "claude:claude-sonnet-5-5" → "Claude Sonnet 5.5".
 */
export function modelName(id: string): string {
  const bare = id.replace(/^[a-z]+:/, "").replace(/@[a-z]+$/, "");
  const claude = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(bare);
  if (claude) {
    const [, family, major, minor] = claude;
    return `Claude ${family[0].toUpperCase()}${family.slice(1)} ${minor ? `${major}.${minor}` : major}`;
  }
  const gpt = /^gpt-(.+)$/.exec(bare);
  if (gpt) return `OpenAI GPT-${gpt[1]}`;
  return bare;
}

/** Who made an app, in one short line: "Built by Claude Opus 5.5 · tested by Claude Sonnet 5.5". */
export function madeBy(m: { models?: { build?: string; test?: string }; built_by?: string } | null | undefined) {
  if (m?.models?.build) {
    const build = modelName(m.models.build);
    const test = m.models.test ? modelName(m.models.test) : "";
    return test && test !== build ? `Built by ${build} · tested by ${test}` : `Built and tested by ${build}`;
  }
  if (m?.built_by?.startsWith("hand")) return "Built by hand";
  return "";
}
