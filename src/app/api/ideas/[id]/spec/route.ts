import { after, connection } from "next/server";
import { z } from "zod";
import { IdeaError } from "@/server/discovery";
import { Answers, runSpecStep, specAction, specState } from "@/server/spec";
import { ownerEmail } from "@/server/user";

const noStore = { "cache-control": "private, no-store" };

async function who(ctx: RouteContext<"/api/ideas/[id]/spec">) {
  const email = await ownerEmail();
  const id = Number((await ctx.params).id);
  return { email, id: Number.isInteger(id) ? id : null };
}

const fail = (err: unknown) => {
  if (err instanceof IdeaError) return Response.json({ error: err.message }, { status: 409, headers: noStore });
  throw err;
};

// Finalize: the idea's questions, answers and spec. The popup polls this while the model works.
export async function GET(_req: Request, ctx: RouteContext<"/api/ideas/[id]/spec">) {
  await connection();
  const { email, id } = await who(ctx);
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (id === null) return Response.json({ error: "No such idea" }, { status: 404 });
  try {
    return Response.json(specState(email, id), { headers: noStore });
  } catch (err) {
    return fail(err);
  }
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("save"), answers: Answers }),
  z.object({ action: z.literal("submit"), answers: Answers }),
  z.object({ action: z.literal("edit") }),
  z.object({ action: z.literal("retry") }),
  z.object({ action: z.literal("build") }),
]);

// One step: start (write the questions), save or submit answers, edit (back to the questions from the
// summary), retry after a failure, or build (hand the spec to the factory). Model work runs afterwards.
export async function POST(req: Request, ctx: RouteContext<"/api/ideas/[id]/spec">) {
  await connection();
  const { email, id } = await who(ctx);
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (id === null) return Response.json({ error: "No such idea" }, { status: 404 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Send { action, answers? }" }, { status: 400 });
  try {
    const step = specAction(email, id, body.data);
    if (step) after(() => runSpecStep(email, id, step));
    return Response.json(specState(email, id), { headers: noStore });
  } catch (err) {
    return fail(err);
  }
}
