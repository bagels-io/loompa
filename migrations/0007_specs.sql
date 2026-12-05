-- Finalize: turning an idea into the spec the factory builds from (src/server/spec.ts). A model reads the
-- idea and its screenshots and asks the person what it couldn't see; their answers (and the pages and
-- documents they point to) go into the spec. At most two rounds of questions. Build hands the spec to
-- the factory through builds.prd, as before.

-- Where the idea is on the way to a spec:
--   ''        not started
--   drafting  the model is writing the questions
--   asking    questions are waiting for answers (spec_round says which round)
--   writing   the model is reading the answers and sources, and writing the spec (or follow-up questions)
--   ready     the spec is in ideas.prd and spec_summary; Build queues it
--   failed    spec_error says why; spec_failed_step (draft | write) says what Retry does again
ALTER TABLE ideas ADD COLUMN spec_status TEXT NOT NULL DEFAULT '';
ALTER TABLE ideas ADD COLUMN spec_round INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ideas ADD COLUMN spec_error TEXT NOT NULL DEFAULT '';
ALTER TABLE ideas ADD COLUMN spec_failed_step TEXT NOT NULL DEFAULT '';
-- JSON { what, inputs[], outputs[], rules[], wording[], checks[], open_points[] }: the summary shown before Build.
ALTER TABLE ideas ADD COLUMN spec_summary TEXT NOT NULL DEFAULT '';

-- One question. kind: text | url | choice | checklist | document.
-- options: JSON array of strings (choice, checklist). suggested: what the screenshots suggest, shown
-- pre-filled (for a checklist, a JSON array of the options to tick). answer: the person's, same form.
CREATE TABLE spec_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idea_id INTEGER NOT NULL REFERENCES ideas(id),
  user_email TEXT NOT NULL,
  round INTEGER NOT NULL,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL,
  prompt TEXT NOT NULL,
  why TEXT NOT NULL DEFAULT '',
  options TEXT NOT NULL DEFAULT '[]',
  suggested TEXT NOT NULL DEFAULT '',
  answer TEXT,
  created_at INTEGER NOT NULL,
  answered_at INTEGER
);
CREATE INDEX spec_questions_idea ON spec_questions (idea_id, round, position);

-- A page or document an answer pointed to, as text: read when the spec is written.
-- kind: url (fetched) | document (pasted or uploaded). error: why a URL couldn't be read.
CREATE TABLE spec_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idea_id INTEGER NOT NULL REFERENCES ideas(id),
  question_id INTEGER REFERENCES spec_questions(id),
  user_email TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX spec_sources_idea ON spec_sources (idea_id);
