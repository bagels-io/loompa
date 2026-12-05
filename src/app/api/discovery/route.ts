import { after, connection } from "next/server";
import { z } from "zod";
import { discoveryState, IdeaError, resetDiscovery, runDiscovery, startDiscovery } from "@/server/discovery";
import { ownerEmail } from "@/server/user";

const noStore = { "cache-control": "private, no-store" };

// What the Ideas tab shows: the latest run, the ideas and the patterns found. Polled while a run is going.
export async function GET() {
  await connection();
  const email = await ownerEmail();
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  return Response.json(discoveryState(email), { headers: noStore });
}

const Body = z.object({ with_images: z.boolean().default(false) });

// "Look for ideas": { "with_images": true } also sends up to 10 screenshots to the model.
// Starts a run in the background and answers at once; a run already going is reused.
export async function POST(req: Request) {
  await connection();
  const email = await ownerEmail();
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return Response.json({ error: "Send { with_images: true | false }" }, { status: 400 });
  const state = discoveryState(email);
  if (!state.enabled)
    return Response.json({ error: "Set OPENAI_API_KEY to look for ideas" }, { status: 409, headers: noStore });
  const { run, started } = startDiscovery(email, body.data.with_images);
  if (started) after(() => runDiscovery(run.id));
  return Response.json(discoveryState(email), { status: started ? 202 : 200, headers: noStore });
}

// "Reset": deletes the user's runs, patterns and ideas, to start over. Builds and apps stay.
export async function DELETE() {
  await connection();
  const email = await ownerEmail();
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  try {
    resetDiscovery(email);
  } catch (err) {
    if (err instanceof IdeaError) return Response.json({ error: err.message }, { status: 409 });
    throw err;
  }
  return Response.json(discoveryState(email), { headers: noStore });
}
