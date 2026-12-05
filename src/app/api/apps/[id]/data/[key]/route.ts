import { connection, NextResponse } from "next/server";
import { DataKey, deleteAppData, loadAppData, saveAppData } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// What a built app has saved for the signed-in user. The app calls these itself (data/<key>,
// relative to its own address): GET gives { value }, PUT takes { value }, DELETE forgets it.
type Ctx = RouteContext<"/api/apps/[id]/data/[key]">;

async function target(ctx: Ctx) {
  await connection();
  const email = await ownerEmail();
  const p = await ctx.params;
  const id = Number(p.id);
  const key = DataKey.safeParse(p.key);
  return email && Number.isInteger(id) && key.success ? { email, id, key: key.data } : null;
}

const none = () => NextResponse.json({ error: "Nothing saved" }, { status: 404, headers: { "cache-control": "no-store" } });

export async function GET(_req: Request, ctx: Ctx) {
  const t = await target(ctx);
  const value = t ? loadAppData(t.email, t.id, t.key) : null;
  if (value === null) return none();
  return new NextResponse(`{"value":${value}}`, {
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  });
}

export async function PUT(req: Request, ctx: Ctx) {
  const t = await target(ctx);
  const body = (await req.json().catch(() => null)) as { value?: unknown } | null;
  if (!t || !body || !("value" in body)) return NextResponse.json({ error: "Send { value }" }, { status: 400 });
  if (!saveAppData(t.email, t.id, t.key, body.value)) return none();
  return NextResponse.json({});
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const t = await target(ctx);
  if (!t) return none();
  deleteAppData(t.email, t.id, t.key);
  return NextResponse.json({});
}
