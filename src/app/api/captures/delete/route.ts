import { connection } from "next/server";
import { z } from "zod";
import { deleteCaptures } from "@/server/captures";
import { ownerEmail } from "@/server/user";

const Body = z.object({ ids: z.array(z.number().int().positive()).min(1).max(500) });

// Delete several screenshots at once: { "ids": [1, 2, 3] }. Only the caller's own are deleted.
export async function POST(req: Request) {
  await connection();
  const email = await ownerEmail();
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Send { ids: [numbers] }" }, { status: 400 });
  return Response.json({ deleted: deleteCaptures(email, body.data.ids) });
}
