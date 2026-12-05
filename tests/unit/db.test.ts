import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { openDb } from "@/server/db";

const dir = mkdtempSync(path.join(tmpdir(), "migrations-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("migrations", () => {
  it("applies numbered files in order and records the last in user_version", () => {
    writeFileSync(path.join(dir, "0001_a.sql"), "CREATE TABLE a (x INTEGER);");
    writeFileSync(path.join(dir, "0002_b.sql"), "ALTER TABLE a ADD COLUMN y TEXT;");
    writeFileSync(path.join(dir, "notes.txt"), "not a migration");
    const db = openDb(":memory:", dir);
    expect(db.prepare("PRAGMA user_version").get()).toEqual({ user_version: 2 });
    db.prepare("INSERT INTO a (x, y) VALUES (1, 'z')").run();
  });

  it("rolls back a failing migration and says which one", () => {
    const bad = mkdtempSync(path.join(tmpdir(), "migrations-bad-"));
    writeFileSync(path.join(bad, "0001_ok.sql"), "CREATE TABLE ok (x INTEGER);");
    writeFileSync(path.join(bad, "0002_broken.sql"), "CREATE TABLE half (x INTEGER); NOT SQL;");
    expect(() => openDb(":memory:", bad)).toThrow(/0002_broken\.sql/);
    rmSync(bad, { recursive: true, force: true });
  });

  it("the project's own migrations apply cleanly", () => {
    const db = openDb(":memory:");
    expect(Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version)).toBeGreaterThan(
      0,
    );
  });
});
