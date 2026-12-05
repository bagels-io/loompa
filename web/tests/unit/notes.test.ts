import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { openDb, useDb } from "@/server/db";
import { addNote, listNotes } from "@/server/notes";

// Example tests for the starter feature: replace along with it.
describe("notes", () => {
  beforeEach(() => useDb(openDb(":memory:")));

  it("adds and lists, newest first", () => {
    addNote({ body: "first" });
    addNote({ body: "  second  " }, "k@example.com");
    expect(listNotes().map((n) => [n.body, n.author])).toEqual([
      ["second", "k@example.com"],
      ["first", ""],
    ]);
  });

  it("refuses empty and oversized notes", () => {
    expect(() => addNote({ body: "   " })).toThrow(ZodError);
    expect(() => addNote({ body: "x".repeat(501) })).toThrow(ZodError);
    expect(() => addNote(null)).toThrow(ZodError);
    expect(listNotes()).toEqual([]);
  });
});
