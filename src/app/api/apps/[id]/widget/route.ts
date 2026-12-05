import { connection, NextResponse } from "next/server";
import { widgetHtml } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// A built app: the one HTML file the factory handed back, shown in an iframe on the Apps tab.
// Its address matters: the app keeps its data at data/<key> next to this route.
export async function GET(_req: Request, ctx: RouteContext<"/api/apps/[id]/widget">) {
  await connection();
  const email = await ownerEmail();
  const id = Number((await ctx.params).id);
  const html = email && Number.isInteger(id) ? widgetHtml(email, id) : null;
  if (!html) return NextResponse.json({ error: "No such app" }, { status: 404 });
  return new NextResponse(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
