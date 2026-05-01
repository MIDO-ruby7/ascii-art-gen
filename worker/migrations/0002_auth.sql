CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,       -- "<provider>:<sub>" e.g. "google:1234"
  email      TEXT NOT NULL,
  name       TEXT NOT NULL,
  picture    TEXT,
  provider   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
