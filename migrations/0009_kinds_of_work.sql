-- Kinds of work (src/server/playbook.ts): what a pattern is made of, what an idea removes, and the
-- systems the data comes from. JSON arrays, '[]' when unknown (rows from before this migration).

-- The kinds the pattern is made of, in order, e.g. ["look_up","calculate","check_rules","write_template"].
ALTER TABLE patterns ADD COLUMN kinds TEXT NOT NULL DEFAULT '[]';
-- The job as seen: what goes in, the rules or calculations applied (with their numbers), what comes out.
ALTER TABLE patterns ADD COLUMN inputs TEXT NOT NULL DEFAULT '[]';
ALTER TABLE patterns ADD COLUMN rules TEXT NOT NULL DEFAULT '[]';
ALTER TABLE patterns ADD COLUMN outputs TEXT NOT NULL DEFAULT '[]';
-- Systems the records came from: [{ name, address, holds }]. address is '' when it wasn't visible.
ALTER TABLE patterns ADD COLUMN sources TEXT NOT NULL DEFAULT '[]';

-- The kinds the idea's app handles, and the observed steps it makes unnecessary.
ALTER TABLE ideas ADD COLUMN kinds TEXT NOT NULL DEFAULT '[]';
ALTER TABLE ideas ADD COLUMN removes TEXT NOT NULL DEFAULT '[]';
-- 1 when a closer look at the pattern's screenshots (as images) refined the idea.
ALTER TABLE ideas ADD COLUMN refined INTEGER NOT NULL DEFAULT 0;
-- The data sources the finished spec lets the app read: [{ address, holds, format }]. Set when the spec
-- is written; copied to app_sources when it is built.
ALTER TABLE ideas ADD COLUMN spec_sources TEXT NOT NULL DEFAULT '[]';

-- The addresses a built app may read through loompa (GET /api/apps/<id>/source?url=...). A request is
-- allowed when its address has the same origin and path as one of these; the query may differ.
CREATE TABLE app_sources (
  build_id INTEGER NOT NULL REFERENCES builds(id),
  url TEXT NOT NULL,
  holds TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (build_id, url)
);
