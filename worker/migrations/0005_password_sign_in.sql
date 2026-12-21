ALTER TABLE users ADD COLUMN username TEXT CHECK (
  username IS NULL
  OR (
    length(username) BETWEEN 3 AND 32
    AND username NOT GLOB '*[^a-z0-9_]*'
  )
);

CREATE UNIQUE INDEX users_username ON users (username);

ALTER TABLE users ADD COLUMN password_hash TEXT;

CREATE TABLE sign_in_failures (
  username TEXT PRIMARY KEY,
  failures INTEGER NOT NULL,
  locked_until TEXT,
  updated_at TEXT NOT NULL
);

DROP TABLE login_codes;

DELETE FROM sessions;
