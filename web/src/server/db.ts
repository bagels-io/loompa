// A thin wrapper over node:sqlite: one connection, plain SQL, and numbered
// migrations (migrations/0001_*.sql …) tracked with PRAGMA user_version.
// Add a migration: a new file with the next number. Never edit one that has shipped.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { dataDir } from "./env";

export type Db = DatabaseSync;

const MIGRATIONS = path.join(/*turbopackIgnore: true*/ process.cwd(), "migrations");

/** Applies every migration numbered above the database's user_version, each in a transaction. */
export function migrate(db: Db, dir = MIGRATIONS) {
  const current = Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version);
  const files = readdirSync(dir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort();
  for (const f of files) {
    const n = Number(f.slice(0, 4));
    if (n <= current) continue;
    db.exec("BEGIN");
    try {
      db.exec(readFileSync(path.join(dir, f), "utf8"));
      db.exec(`PRAGMA user_version = ${n}`);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw new Error(`migration ${f} failed: ${(err as Error).message}`);
    }
  }
}

/** Opens (creating if needed) and migrates a database file; ":memory:" for tests. */
export function openDb(file: string, migrationsDir = MIGRATIONS): Db {
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  migrate(db, migrationsDir);
  return db;
}

// One connection per process, kept across dev-server reloads.
const g = globalThis as unknown as { __db?: { file: string; db: Db } };
export function db(): Db {
  const file = path.join(dataDir(), "app.db");
  if (g.__db?.file !== file) g.__db = { file, db: openDb(file) };
  return g.__db.db;
}

/** Tests: use this database instead of the file one. */
export function useDb(d: Db) {
  g.__db = { file: path.join(dataDir(), "app.db"), db: d };
}

export const all = <T>(sql: string, ...params: SQLInputValue[]) =>
  db()
    .prepare(sql)
    .all(...params) as T[];
export const get = <T>(sql: string, ...params: SQLInputValue[]) =>
  db()
    .prepare(sql)
    .get(...params) as T | undefined;
export const run = (sql: string, ...params: SQLInputValue[]) =>
  db()
    .prepare(sql)
    .run(...params);
