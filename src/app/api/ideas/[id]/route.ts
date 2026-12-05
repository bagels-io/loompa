import { connection } from "next/server";
import { z } from "zod";
import { approveIdea, dismissIdea, IdeaError, restoreIdea } from "@/server/discovery";
import { ownerEmail } from "@/server/user";

const Body = z.object({ action: z.enum(["approve", "dismiss", "restore"]) });

// Decide on an idea: { "action": "approve" } queues it for the factory; "dismiss" hides it; "restore"
// brings a dismissed one back.
export async function POST(req: Request, ctx: RouteContext<"/api/ideas/[id]">) {
  await connection();
  const email = await ownerEmail();
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !body.success)
    return Response.json({ error: 'Send { action: "approve" | "dismiss" | "restore" }' }, { status: 400 });
  try {
    const act = { approve: approveIdea, dismiss: dismissIdea, restore: restoreIdea }[body.data.action];
    const idea = act(email, id);
    return Response.json({ idea });
  } catch (err) {
    if (err instanceof IdeaError) return Response.json({ error: err.message }, { status: 409 });
    throw err;
  }
}
