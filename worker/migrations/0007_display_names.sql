ALTER TABLE users ADD COLUMN display_name TEXT CHECK (
  display_name IS NULL
  OR length(display_name) BETWEEN 2 AND 24
);

ALTER TABLE users ADD COLUMN display_name_key TEXT;

CREATE UNIQUE INDEX users_display_name_key ON users (display_name_key);

CREATE TABLE display_name_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id),
  at TEXT NOT NULL
);

CREATE INDEX display_name_changes_user_at ON display_name_changes (user_id, at);
