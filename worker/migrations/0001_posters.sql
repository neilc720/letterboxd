CREATE TABLE IF NOT EXISTS posters (
  lookup_key TEXT PRIMARY KEY,
  poster TEXT,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS posters_expiry ON posters(expires);
