CREATE TABLE life_records (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN ('memory','party','idea','origin')),
 data TEXT NOT NULL CHECK(json_valid(data)),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE life_audit (
 id TEXT PRIMARY KEY,
 record_id TEXT NOT NULL REFERENCES life_records(id),
 before_data TEXT,
 after_data TEXT NOT NULL CHECK(json_valid(after_data)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE palate_snapshots (
 id TEXT PRIMARY KEY,
 fingerprint TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX life_records_kind ON life_records(kind,active);
