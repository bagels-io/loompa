// Makes the pitch illustrations with OpenAI's image model. Run: node pitch/tools/art.mjs [name...]
// Needs OPENAI_API_KEY in the environment. Skips images that already exist unless named.
import OpenAI from "openai";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "art");
const STYLE =
  "Painterly cinematic illustration, warm golden light, rich plum purple and gold palette with cream highlights, whimsical 1970s storybook feel. No text, no letters, no logos.";

const ART = {
  factory:
    "Interior of a vast whimsical confectionery factory: a river of molten chocolate, candy-striped pipes, giant lollipop trees, and rows of small cheerful workers in plum overalls and cream caps tending brass machines and conveyor belts.",
  imagination:
    "A glowing doorway opening from a plain grey office onto a dreamlike world of candy hills, swirling purple and gold skies and floating sweets; the plain office in the foreground, the wonder beyond the door.",
  cityhall:
    "A friendly city hall clerk at a wooden desk in a permit office, piles of building permit forms, a rubber stamp, two computer monitors with forms, a wall clock, tired but kind expression, afternoon light through tall windows.",
  helper:
    "A small round cheerful factory helper character, original design, in a plum jumpsuit, cream cap and gold bow tie, waving goodbye with a big smile, standing on a cream background with a soft golden glow. 3D animated film render.",
};

const client = new OpenAI();
mkdirSync(OUT, { recursive: true });
const wanted = process.argv.slice(2);
for (const [name, prompt] of Object.entries(ART)) {
  const file = join(OUT, `${name}.png`);
  if (wanted.length ? !wanted.includes(name) : existsSync(file)) continue;
  const res = await client.images.generate({
    model: process.env.IMAGE_MODEL ?? "gpt-image-2",
    prompt: `${prompt} ${STYLE}`,
    size: "1536x1024",
    quality: "medium",
  });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(res.data[0].b64_json, "base64"));
  console.log("made", name, res.usage ? JSON.stringify(res.usage) : "");
}
