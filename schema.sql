CREATE TABLE IF NOT EXISTS shares (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, document TEXT NOT NULL, response TEXT,
  created INTEGER NOT NULL DEFAULT (unixepoch()), replied INTEGER
);
CREATE INDEX IF NOT EXISTS expiry ON shares(created);
