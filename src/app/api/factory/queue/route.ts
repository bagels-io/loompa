import { connection, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { isFactory, NewBuild, queueBuild } from "@/server/builds";

const Input = NewBuild.extend({ user_email: z.string().trim().min(1).max(200).default("local") });

// Queues a build from a PRD without going through the Ideas tab: for scripts and for trying the
// factory on a PRD written by hand. Same token as the factory's worker.
export async function POST(req: Request) {
  await connection();
  if (!isFactory(req)) return NextResponse.json({ error: "Unknown factory token" }, { status: 401 });
  try {
    const { user_email, ...build } = Input.parse(await req.json().catch(() => null));
    const b = queueBuild(user_email, build);
    return NextResponse.json({ id: b.id, status: b.status }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) return NextResponse.json({ error: z.prettifyError(err) }, { status: 400 });
    throw err;
  }
}
