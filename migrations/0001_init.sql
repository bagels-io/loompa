-- First migration. Each file runs once, in a transaction, in number order;
-- PRAGMA user_version records the last one applied.

-- Example table for the starter notes page: replace with the real schema.
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
