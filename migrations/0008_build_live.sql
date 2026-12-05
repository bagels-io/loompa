-- The factory's live detail for a build, as JSON: one cell per check with its verdict, what each
-- working agent is doing right now, and the latest events. Replaced on every status report; the
-- Factory sidebar on the Ideas tab draws it.
ALTER TABLE builds ADD COLUMN live TEXT NOT NULL DEFAULT '{}';
