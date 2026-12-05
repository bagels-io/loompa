-- What the AI saw in each screenshot: one row per capture, written by src/server/analysis.ts.
-- status: done | error | skipped (an image type the model can't read).
CREATE TABLE capture_analyses (
  capture_id INTEGER PRIMARY KEY REFERENCES captures(id),
  status TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  activity TEXT NOT NULL DEFAULT '',
  app TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  -- JSON array of short strings: concrete things visible on screen.
  details TEXT NOT NULL DEFAULT '[]',
  repetitive INTEGER NOT NULL DEFAULT 0,
  sensitive INTEGER NOT NULL DEFAULT 0,
  model TEXT NOT NULL DEFAULT '',
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
