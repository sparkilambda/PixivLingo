ALTER TABLE users ADD COLUMN bio TEXT CHECK (
  bio IS NULL
  OR length(bio) <= 300
);

ALTER TABLE users ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'private' CHECK (
  profile_visibility IN ('private', 'public')
);

ALTER TABLE users ADD COLUMN hide_activity INTEGER NOT NULL DEFAULT 0 CHECK (
  hide_activity IN (0, 1)
);

CREATE TABLE user_links (
  user_id TEXT NOT NULL REFERENCES users (id),
  position INTEGER NOT NULL CHECK (position >= 0),
  url TEXT NOT NULL CHECK (length(url) BETWEEN 1 AND 300),
  platform TEXT,
  PRIMARY KEY (user_id, position)
);

CREATE UNIQUE INDEX user_links_user_url ON user_links (user_id, url);

CREATE TABLE profile_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id),
  at TEXT NOT NULL
);

CREATE INDEX profile_changes_user_at ON profile_changes (user_id, at);

CREATE TABLE moderation_actions_new (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users (id),
  action TEXT NOT NULL CHECK (
    action IN (
      'delete_region',
      'delete_candidate',
      'timeout',
      'ban',
      'lift',
      'edit_region',
      'dismiss_report',
      'resolve_report',
      'apply_report',
      'clear_profile'
    )
  ),
  target_type TEXT NOT NULL CHECK (
    target_type IN ('region', 'candidate', 'user', 'report')
  ),
  target_id TEXT NOT NULL,
  until TEXT,
  created_at TEXT NOT NULL
);

INSERT INTO moderation_actions_new (
  id,
  actor_id,
  action,
  target_type,
  target_id,
  until,
  created_at
)
SELECT
  id,
  actor_id,
  action,
  target_type,
  target_id,
  until,
  created_at
FROM moderation_actions;

DROP TABLE moderation_actions;

ALTER TABLE moderation_actions_new RENAME TO moderation_actions;

CREATE INDEX moderation_actions_target ON moderation_actions (target_type, target_id);
CREATE INDEX moderation_actions_created ON moderation_actions (created_at, id);
