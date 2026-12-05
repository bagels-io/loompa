import { connection, NextResponse } from "next/server";
import { evidenceHtml } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// How we know a built app works: the factory's evidence page (every check, its screenshot, the review).
export async function GET(_req: Request, ctx: RouteContext<"/api/apps/[id]/evidence">) {
  await connection();
  const email = await ownerEmail();
  const id = Number((await ctx.params).id);
  const html = email && Number.isInteger(id) ? evidenceHtml(email, id) : null;
  if (!html) return NextResponse.json({ error: "No evidence page for this app" }, { status: 404 });
  return new NextResponse(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
