CREATE TABLE recommendation_picks (
 id TEXT PRIMARY KEY,
 source TEXT NOT NULL CHECK(source IN ('chooser','sommelier')),
 source_ref TEXT NOT NULL,
 wine_id TEXT REFERENCES wines(id) ON DELETE SET NULL,
 wine_data TEXT NOT NULL CHECK(json_valid(wine_data)),
 meal TEXT NOT NULL DEFAULT '',
 reason TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE recommendation_feedback (
 id TEXT PRIMARY KEY,
 recommendation_id TEXT NOT NULL REFERENCES recommendation_picks(id),
 verdict TEXT NOT NULL CHECK(verdict IN ('loved','okay','not_for_me','not_tried')),
 tags TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(tags)),
 notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX recommendation_feedback_pick ON recommendation_feedback(recommendation_id);
