CREATE TABLE posts (
  illust_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  r18 INTEGER NOT NULL CHECK (r18 IN (0, 1)),
  updated_at TEXT NOT NULL
);

CREATE INDEX candidates_language_created ON candidates (language, created_at);
CREATE INDEX regions_created_id ON regions (created_at, id);
