-- Sessions are installation-specific. Never include them in backup or restore.
CREATE TABLE owner_sessions (
  digest TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
