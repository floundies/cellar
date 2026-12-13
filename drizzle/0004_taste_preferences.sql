ALTER TABLE settings ADD COLUMN taste_preferences TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(taste_preferences));
