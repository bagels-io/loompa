import { connection, NextResponse } from "next/server";
import { DeviceName, renameDevice, revokeDevice } from "@/server/devices";
import { env } from "@/server/env";
import { currentUser } from "@/server/user";

// Disconnect a Mac: its token stops working.
export async function DELETE(_req: Request, ctx: RouteContext<"/api/devices/[id]">) {
  await connection();
  const email = (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || !revokeDevice(email, id)) {
    return NextResponse.json({ error: "No such device" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}

// Rename a computer: { "name": "Work MacBook" }.
export async function PATCH(req: Request, ctx: RouteContext<"/api/devices/[id]">) {
  await connection();
  const email = (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const body = DeviceName.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Give a name of 1 to 60 characters" }, { status: 400 });
  if (!Number.isInteger(id) || !renameDevice(email, id, body.data)) {
    return NextResponse.json({ error: "No such device" }, { status: 404 });
  }
  return NextResponse.json({ name: body.data.name });
}
