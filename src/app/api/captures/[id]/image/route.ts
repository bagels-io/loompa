import { readFile } from "node:fs/promises";
import { connection, NextResponse } from "next/server";
import { captureFile } from "@/server/captures";
import { env } from "@/server/env";
import { currentUser } from "@/server/user";

// A screenshot's image, for the timeline. Behind the same login as the rest of the app.
export async function GET(_req: Request, ctx: RouteContext<"/api/captures/[id]/image">) {
  await connection();
  const email = (await currentUser())?.email ?? (env().GATE !== "sso" ? "local" : null);
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const f = Number.isInteger(id) ? captureFile(email, id) : null;
  if (!f) return NextResponse.json({ error: "No such screenshot" }, { status: 404 });
  const data = await readFile(f.path).catch(() => null);
  if (!data) return NextResponse.json({ error: "Image missing" }, { status: 404 });
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "content-type": f.mime,
      "cache-control": "private, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
