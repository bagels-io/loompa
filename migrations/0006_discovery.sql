-- Looking for ideas (src/server/discovery.ts). Each press of "Look for ideas" is a run: it reads a user's
-- recent screenshot descriptions (and, if asked, some of the screenshots), finds patterns of repeated
-- work, and proposes apps for them. Times are milliseconds since 1970.

-- One run. status: running | done | failed.
CREATE TABLE discovery_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  -- 1 when screenshots were sent to the model as well as their descriptions.
  with_images INTEGER NOT NULL DEFAULT 0,
  -- What it read and what it found.
  screenshots INTEGER NOT NULL DEFAULT 0,
  images INTEGER NOT NULL DEFAULT 0,
  sessions INTEGER NOT NULL DEFAULT 0,
  patterns INTEGER NOT NULL DEFAULT 0,
  ideas INTEGER NOT NULL DEFAULT 0,
  model TEXT NOT NULL DEFAULT '',
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  started_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX discovery_runs_user ON discovery_runs (user_email, started_at);

-- Work seen more than once: observed facts only.
CREATE TABLE patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL REFERENCES discovery_runs(id),
  user_email TEXT NOT NULL,
  name TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  -- JSON arrays of short strings.
  steps TEXT NOT NULL DEFAULT '[]',
  apps TEXT NOT NULL DEFAULT '[]',
  -- JSON [{ capture_ids: [..], start, end }]: each time it was seen, with its screenshots.
  occurrences TEXT NOT NULL DEFAULT '[]',
  times_seen INTEGER NOT NULL DEFAULT 0,
  -- Total minutes between the first and last screenshot of each occurrence.
  minutes_observed REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX patterns_run ON patterns (run_id);

-- A proposed app, from one pattern. status: new | approved | dismissed.
-- A new run deletes the user's earlier ideas that are still new; approved and dismissed ones stay.
CREATE TABLE ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL REFERENCES discovery_runs(id),
  pattern_id INTEGER REFERENCES patterns(id),
  user_email TEXT NOT NULL,
  name TEXT NOT NULL,
  blurb TEXT NOT NULL DEFAULT '',
  problem TEXT NOT NULL DEFAULT '',
  solution TEXT NOT NULL DEFAULT '',
  -- What the factory gets word for word when the idea is approved (see docs/factory.md).
  prd TEXT NOT NULL DEFAULT '',
  -- JSON array of capture ids: the screenshots that show the problem.
  evidence TEXT NOT NULL DEFAULT '[]',
  -- The estimate: hours_per_month = minutes_saved × times_per_week × 4.33 ÷ 60, worked out in code.
  minutes_saved REAL NOT NULL DEFAULT 0,
  times_per_week REAL NOT NULL DEFAULT 0,
  hours_per_month REAL NOT NULL DEFAULT 0,
  -- JSON arrays of short strings.
  assumptions TEXT NOT NULL DEFAULT '[]',
  limitations TEXT NOT NULL DEFAULT '[]',
  alternatives TEXT NOT NULL DEFAULT '',
  -- low | medium | high
  confidence TEXT NOT NULL DEFAULT 'low',
  complexity TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'new',
  -- The build queued when it was approved.
  build_id INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX ideas_user ON ideas (user_email, status, created_at);
