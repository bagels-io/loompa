// Example feature (the starter page): replace with the real thing.
import { z } from "zod";
import { all, get, run } from "./db";

export type Note = { id: number; body: string; author: string; created_at: number };

/** What the API accepts: checked with Zod before it reaches SQL. */
export const NewNote = z.object({
  body: z.string().trim().min(1, "Write something first").max(500, "500 characters at most"),
});

export const listNotes = () => all<Note>("SELECT * FROM notes ORDER BY id DESC LIMIT 50");

export function addNote(input: unknown, author = ""): Note {
  const { body } = NewNote.parse(input);
  const r = run("INSERT INTO notes (body, author, created_at) VALUES (?, ?, ?)", body, author, Date.now());
  return get<Note>("SELECT * FROM notes WHERE id = ?", Number(r.lastInsertRowid))!;
}
