CREATE TABLE wines (id TEXT PRIMARY KEY, identity TEXT NOT NULL UNIQUE, data TEXT NOT NULL CHECK(json_valid(data)), photo TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE inventory (wine_id TEXT PRIMARY KEY REFERENCES wines(id), quantity INTEGER NOT NULL CHECK(quantity>=0 AND quantity<=10000), version INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE events (id TEXT PRIMARY KEY, wine_id TEXT NOT NULL REFERENCES wines(id), kind TEXT NOT NULL, before_qty INTEGER NOT NULL, after_qty INTEGER NOT NULL, version INTEGER NOT NULL, notes TEXT NOT NULL DEFAULT '', rating REAL CHECK(rating>=0 AND rating<=5), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, undone INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK(id=1), daily REAL NOT NULL DEFAULT 0 CHECK(daily>=0), monthly REAL NOT NULL DEFAULT 0 CHECK(monthly>=0));
--> statement-breakpoint
CREATE TABLE usage (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, reserved REAL NOT NULL, input_tokens INTEGER, output_tokens INTEGER);
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
