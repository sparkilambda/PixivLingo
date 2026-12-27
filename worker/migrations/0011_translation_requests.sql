CREATE TABLE translation_requests (
  illust_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  language TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (illust_id, user_id)
);

CREATE INDEX translation_requests_illust_language ON translation_requests (
  illust_id,
  language
);

CREATE INDEX translation_requests_user_id ON translation_requests (user_id);

CREATE TABLE request_writes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id),
  at TEXT NOT NULL
);

CREATE INDEX request_writes_user_at ON request_writes (user_id, at);
