CREATE TABLE IF NOT EXISTS records (
  kind TEXT NOT NULL CHECK(kind IN ('orders','cards','anchors')),
  id TEXT NOT NULL,
  value TEXT NOT NULL CHECK(length(value) <= 250000),
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(kind,id)
);
