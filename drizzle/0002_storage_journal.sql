CREATE TABLE storage_units (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('rack','fridge')), shelves INTEGER NOT NULL CHECK(shelves BETWEEN 1 AND 30), slots INTEGER NOT NULL CHECK(slots BETWEEN 1 AND 30), temperature REAL, provisional INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE placements (unit_id TEXT NOT NULL REFERENCES storage_units(id), shelf INTEGER NOT NULL CHECK(shelf>=1), slot INTEGER NOT NULL CHECK(slot>=1), wine_id TEXT NOT NULL REFERENCES wines(id), PRIMARY KEY(unit_id,shelf,slot));
--> statement-breakpoint
CREATE TABLE storage_events (id TEXT PRIMARY KEY, wine_id TEXT NOT NULL REFERENCES wines(id), description TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
ALTER TABLE events ADD COLUMN reminder_dismissed INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TRIGGER placement_bounds BEFORE INSERT ON placements BEGIN SELECT RAISE(ABORT,'Slot exceeds storage capacity') WHERE NOT EXISTS(SELECT 1 FROM storage_units WHERE id=NEW.unit_id AND NEW.shelf<=shelves AND NEW.slot<=slots); SELECT RAISE(ABORT,'All bottles already have a location') WHERE (SELECT COUNT(*) FROM placements WHERE wine_id=NEW.wine_id)>=(SELECT quantity FROM inventory WHERE wine_id=NEW.wine_id); END;
--> statement-breakpoint
CREATE TRIGGER storage_resize BEFORE UPDATE ON storage_units BEGIN SELECT RAISE(ABORT,'Move bottles before reducing storage capacity') WHERE EXISTS(SELECT 1 FROM placements WHERE unit_id=NEW.id AND (shelf>NEW.shelves OR slot>NEW.slots)); END;
