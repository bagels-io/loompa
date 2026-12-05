-- The factory: one build per approved idea, and what each built app has saved.

-- A build is a request for the software factory (softFac) to turn a PRD into an app. The factory's
-- worker takes the oldest queued build, reports each stage while it works, and hands back one
-- self-contained HTML file (the app, shown as a widget), a manifest and an evidence page.
-- status: queued | building | done | failed.
CREATE TABLE builds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email TEXT NOT NULL,
  -- The idea it came from, when there is one.
  idea_id INTEGER,
  name TEXT NOT NULL,
  blurb TEXT NOT NULL DEFAULT '',
  prd TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  -- The factory's latest report: the stage it is in, all six stages as JSON
  -- ([{name, state, detail}]), check counts ({total, passed, failed} or null) and who is working.
  stage TEXT NOT NULL DEFAULT '',
  stages TEXT NOT NULL DEFAULT '[]',
  checks TEXT NOT NULL DEFAULT 'null',
  agents TEXT NOT NULL DEFAULT '[]',
  -- Why it was not published, when status is failed.
  reason TEXT NOT NULL DEFAULT '',
  -- The result: the factory's manifest (JSON), the app, the page that shows how it was checked, and
  -- the app's illustration for its tile (an SVG the factory drew; only ever shown as an image).
  manifest TEXT NOT NULL DEFAULT '',
  widget_html TEXT NOT NULL DEFAULT '',
  evidence_html TEXT NOT NULL DEFAULT '',
  art_svg TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX builds_user ON builds (user_email, status, created_at);

-- What a built app has saved for a user: the app calls /api/apps/<build id>/data/<key>.
-- value is JSON.
CREATE TABLE app_data (
  build_id INTEGER NOT NULL REFERENCES builds(id),
  user_email TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (build_id, user_email, key)
);
