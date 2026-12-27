CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('translation', 'region_edit')),
  reporter_id TEXT NOT NULL REFERENCES users (id),
  region_id TEXT NOT NULL REFERENCES regions (id),
  candidate_id TEXT REFERENCES candidates (id),
  reason TEXT CHECK (
    reason IS NULL
    OR reason IN ('wrong', 'machine', 'offensive', 'spam', 'other')
  ),
  note TEXT,
  suggested_text TEXT,
  suggested_x REAL,
  suggested_y REAL,
  suggested_w REAL,
  suggested_h REAL,
  status TEXT NOT NULL CHECK (
    status IN ('open', 'resolved', 'dismissed', 'applied')
  ),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT REFERENCES users (id),
  CHECK (
    (
      kind = 'translation'
      AND candidate_id IS NOT NULL
      AND reason IS NOT NULL
      AND suggested_text IS NULL
      AND suggested_x IS NULL
      AND suggested_y IS NULL
      AND suggested_w IS NULL
      AND suggested_h IS NULL
    )
    OR (
      kind = 'region_edit'
      AND candidate_id IS NULL
      AND reason IS NULL
      AND (
        suggested_text IS NOT NULL
        OR (
          suggested_x IS NOT NULL
          AND suggested_y IS NOT NULL
          AND suggested_w IS NOT NULL
          AND suggested_h IS NOT NULL
        )
      )
      AND (
        (
          suggested_x IS NULL
          AND suggested_y IS NULL
          AND suggested_w IS NULL
          AND suggested_h IS NULL
        )
        OR (
          suggested_x IS NOT NULL
          AND suggested_y IS NOT NULL
          AND suggested_w IS NOT NULL
          AND suggested_h IS NOT NULL
        )
      )
    )
  )
);

CREATE UNIQUE INDEX reports_open_target ON reports (
  reporter_id,
  kind,
  region_id,
  IFNULL(candidate_id, '')
)
WHERE status = 'open';

CREATE INDEX reports_status_created ON reports (status, created_at, id);
CREATE INDEX reports_reporter_created ON reports (reporter_id, created_at);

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
      'apply_report'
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
