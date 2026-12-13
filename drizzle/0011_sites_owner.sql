-- Sites only. This identity binding is never exported or restored.
CREATE TABLE sites_owner (
  id INTEGER PRIMARY KEY CHECK(id=1),
  digest TEXT NOT NULL
);
