import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { addNote, listNotes } from "@/server/notes";
import { currentUser } from "@/server/user";

export async function GET() {
  await connection();
  return NextResponse.json({ notes: listNotes() });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  try {
    const note = addNote(body, (await currentUser())?.email ?? "");
    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.issues[0]?.message }, { status: 400 });
    throw err;
  }
}
