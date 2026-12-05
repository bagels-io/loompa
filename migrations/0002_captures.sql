-- The Mac app: devices that may send screenshots, and the screenshots they sent.

-- A device is one Mac running the loompa app, connected to one user. Its token is shown once,
-- when it is made; only a SHA-256 of it is kept.
CREATE TABLE devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER,
  revoked_at INTEGER
);

-- One screenshot of one display. The image is a file under DATA_DIR/captures; `file` is its path
-- relative to that folder. Times are milliseconds since 1970.
CREATE TABLE captures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL REFERENCES devices(id),
  user_email TEXT NOT NULL,
  captured_at INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  display INTEGER NOT NULL DEFAULT 0,
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL,
  mime TEXT NOT NULL,
  file TEXT NOT NULL,
  app_bundle TEXT NOT NULL DEFAULT '',
  app_name TEXT NOT NULL DEFAULT '',
  window_title TEXT NOT NULL DEFAULT '',
  -- The Mac's own id for this capture, so a retried upload is stored once.
  client_id TEXT NOT NULL,
  UNIQUE (device_id, client_id)
);
CREATE INDEX captures_user_time ON captures (user_email, captured_at);
