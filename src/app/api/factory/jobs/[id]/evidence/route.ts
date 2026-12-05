import { connection, NextResponse } from "next/server";
import { isFactory, saveEvidence } from "@/server/builds";

// The evidence page for a build (HTML in the body): every check, its screenshot and what the tester
// saw. Sent on its own because it is a few megabytes.
export async function POST(req: Request, ctx: RouteContext<"/api/factory/jobs/[id]/evidence">) {
  await connection();
  if (!isFactory(req)) return NextResponse.json({ error: "Unknown factory token" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const html = await req.text();
  if (!Number.isInteger(id) || !html || html.length > 20_000_000) {
    return NextResponse.json({ error: "No such build, or no page" }, { status: 400 });
  }
  const ok = saveEvidence(id, html);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
