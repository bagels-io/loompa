import { connection, NextResponse } from "next/server";
import { isFactory, requeueBuild } from "@/server/builds";

// Puts a build back in the queue to be built again from its PRD: after a failure or a wrong result,
// or when the worker that had it died. Its earlier result is dropped. Same token as the worker.
export async function POST(req: Request, ctx: RouteContext<"/api/factory/jobs/[id]/requeue">) {
  await connection();
  if (!isFactory(req)) return NextResponse.json({ error: "Unknown factory token" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const ok = Number.isInteger(id) && requeueBuild(id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
