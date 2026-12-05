import { connection, NextResponse } from "next/server";
import { allowedSource, readSource, SourceError } from "@/server/sources";
import { ownerEmail } from "@/server/user";

// A data source, read for a built app: source?url=<address>, relative to the app's own address. Only the
// addresses in the app's spec (## Data sources) are allowed; see src/server/sources.ts. The answer is
// passed on as it came (JSON, HTML or text), with the source's status.
export async function GET(req: Request, ctx: RouteContext<"/api/apps/[id]/source">) {
  await connection();
  const email = await ownerEmail();
  const id = Number((await ctx.params).id);
  if (!email || !Number.isInteger(id)) return NextResponse.json({ error: "No such app" }, { status: 404 });
  try {
    const u = allowedSource(email, id, new URL(req.url).searchParams.get("url"));
    const r = await readSource(u);
    return new NextResponse(r.body, {
      status: r.status,
      headers: {
        "content-type": r.type,
        "cache-control": "private, no-store",
        // Shown to the app as data, never as a page of loompa's.
        "x-content-type-options": "nosniff",
        "content-security-policy": "sandbox",
      },
    });
  } catch (err) {
    if (err instanceof SourceError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
