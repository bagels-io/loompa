import { connection, NextResponse } from "next/server";
import { revokeDevice } from "@/server/devices";
import { env } from "@/server/env";
import { currentUser } from "@/server/user";

// Disconnect a Mac: its token stops working.
export async function DELETE(_req: Request, ctx: RouteContext<"/api/devices/[id]">) {
  await connection();
  const email = (await currentUser())?.email ?? (env().GATE === "none" ? "local" : null);
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || !revokeDevice(email, id)) {
    return NextResponse.json({ error: "No such device" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
