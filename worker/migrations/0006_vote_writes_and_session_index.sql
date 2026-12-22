CREATE TABLE vote_writes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id),
  at TEXT NOT NULL
);

CREATE INDEX vote_writes_user_at ON vote_writes (user_id, at);

CREATE INDEX sessions_user_id ON sessions (user_id);
