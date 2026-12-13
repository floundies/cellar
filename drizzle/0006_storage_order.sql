ALTER TABLE storage_units ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order >= 0);
--> statement-breakpoint
CREATE TABLE storage_unit_edits (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL,
  before_data TEXT,
  after_data TEXT NOT NULL,
  before_order TEXT NOT NULL,
  after_order TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
