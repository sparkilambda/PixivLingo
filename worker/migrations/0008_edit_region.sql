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
      'edit_region'
    )
  ),
  target_type TEXT NOT NULL CHECK (target_type IN ('region', 'candidate', 'user')),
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
