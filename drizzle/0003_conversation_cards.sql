ALTER TABLE messages ADD COLUMN recommendations TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(recommendations));
