import { connection, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { isFactory, reportStatus } from "@/server/builds";

// The factory's worker reports where a build is: the stage, all six stages and the check counts.
export async function POST(req: Request, ctx: RouteContext<"/api/factory/jobs/[id]/status">) {
  await connection();
  if (!isFactory(req)) return NextResponse.json({ error: "Unknown factory token" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "No such build" }, { status: 404 });
  try {
    const ok = reportStatus(id, await req.json().catch(() => null));
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (err) {
    if (err instanceof ZodError) return NextResponse.json({ error: z.prettifyError(err) }, { status: 400 });
    throw err;
  }
}
