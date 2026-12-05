import { connection } from "next/server";
import { deleteCaptures } from "@/server/captures";
import { ownerEmail } from "@/server/user";

// Delete one screenshot (its image and what the AI said about it). Owner only.
export async function DELETE(_req: Request, ctx: RouteContext<"/api/captures/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const email = await ownerEmail();
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!/^\d+$/.test(id)) return Response.json({ error: "not found" }, { status: 404 });
  const deleted = deleteCaptures(email, [Number(id)]);
  return deleted ? new Response(null, { status: 204 }) : Response.json({ error: "not found" }, { status: 404 });
}
