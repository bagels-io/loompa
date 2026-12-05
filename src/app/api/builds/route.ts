import { connection, NextResponse } from "next/server";
import { listBuilds } from "@/server/builds";
import { ownerEmail } from "@/server/user";

// The signed-in user's builds, newest first, for the Factory panel (which polls this while a build runs).
export async function GET() {
  await connection();
  const email = await ownerEmail();
  if (!email) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ builds: listBuilds(email) }, { headers: { "cache-control": "private, no-store" } });
}
