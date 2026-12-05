import { connection, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { finishBuild, isFactory } from "@/server/builds";

// The end of a build: the app as one HTML file with its manifest, or the reason it was not published.
export async function POST(req: Request, ctx: RouteContext<"/api/factory/jobs/[id]/result">) {
  await connection();
  if (!isFactory(req)) return NextResponse.json({ error: "Unknown factory token" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "No such build" }, { status: 404 });
  try {
    const ok = finishBuild(id, await req.json().catch(() => null));
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (err) {
    if (err instanceof ZodError) return NextResponse.json({ error: z.prettifyError(err) }, { status: 400 });
    throw err;
  }
}
