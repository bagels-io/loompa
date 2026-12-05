-- Why the AI flagged a screenshot as sensitive or repetitive: one short sentence each, shown as a
-- tooltip on the badge. Empty when not flagged, and for screenshots described before this.
ALTER TABLE capture_analyses ADD COLUMN sensitive_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE capture_analyses ADD COLUMN repetitive_reason TEXT NOT NULL DEFAULT '';
