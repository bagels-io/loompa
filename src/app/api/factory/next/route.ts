import { connection, NextResponse } from "next/server";
import { isFactory, takeNextBuild } from "@/server/builds";

// The factory's worker asks for the next build (`Authorization: Bearer <FACTORY_TOKEN>`).
// 204 when nothing is waiting.
export async function GET(req: Request) {
  await connection();
  if (!isFactory(req)) return NextResponse.json({ error: "Unknown factory token" }, { status: 401 });
  const b = takeNextBuild();
  if (!b) return new NextResponse(null, { status: 204 });
  return NextResponse.json({ job: { id: b.id, name: b.name, blurb: b.blurb, prd: b.prd, evidence: [] } });
}
