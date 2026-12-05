import { connection, NextResponse } from "next/server";
import { artSvg } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// A built app's illustration for its tile: an SVG the factory drew in loompa's design language.
// It is generated, so it is only ever used as an image (<img>), where scripts in an SVG cannot run,
// and the headers below keep it inert if someone opens the address directly.
export async function GET(_req: Request, ctx: RouteContext<"/api/apps/[id]/art">) {
  await connection();
  const email = await ownerEmail();
  const id = Number((await ctx.params).id);
  const svg = email && Number.isInteger(id) ? artSvg(email, id) : null;
  if (!svg) return NextResponse.json({ error: "No illustration for this app" }, { status: 404 });
  return new NextResponse(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=300",
    },
  });
}
