ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator'));
ALTER TABLE users ADD COLUMN timeout_until TEXT;
ALTER TABLE users ADD COLUMN banned_at TEXT;

ALTER TABLE regions ADD COLUMN deleted_at TEXT;
ALTER TABLE regions ADD COLUMN deleted_by TEXT;
ALTER TABLE candidates ADD COLUMN deleted_at TEXT;
ALTER TABLE candidates ADD COLUMN deleted_by TEXT;

CREATE TABLE moderation_actions (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users (id),
  action TEXT NOT NULL CHECK (
    action IN ('delete_region', 'delete_candidate', 'timeout', 'ban', 'lift')
  ),
  target_type TEXT NOT NULL CHECK (target_type IN ('region', 'candidate', 'user')),
  target_id TEXT NOT NULL,
  until TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX moderation_actions_target ON moderation_actions (target_type, target_id);
