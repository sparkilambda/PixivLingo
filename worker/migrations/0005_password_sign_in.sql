DELETE FROM votes;
DELETE FROM moderation_actions;
DELETE FROM sessions;
DELETE FROM users;

DROP TABLE users;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator')),
  timeout_until TEXT,
  banned_at TEXT,
  username TEXT NOT NULL CHECK (
    length(username) BETWEEN 3 AND 32
    AND username NOT GLOB '*[^a-z0-9_]*'
  ),
  password_hash TEXT NOT NULL CHECK (length(password_hash) > 0)
);

CREATE UNIQUE INDEX users_username ON users (username);

CREATE TABLE sign_in_failures (
  username TEXT PRIMARY KEY,
  failures INTEGER NOT NULL,
  locked_until TEXT,
  updated_at TEXT NOT NULL
);

DROP TABLE login_codes;
