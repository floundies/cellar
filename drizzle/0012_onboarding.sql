-- A single installation may finish setup once, even from two open browsers.
ALTER TABLE settings ADD COLUMN onboarding_id TEXT;
