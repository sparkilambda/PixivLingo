CREATE TABLE reports_new (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('translation', 'region_edit')),
  reporter_id TEXT NOT NULL REFERENCES users (id),
  region_id TEXT NOT NULL REFERENCES regions (id),
  candidate_id TEXT REFERENCES candidates (id),
  reason TEXT CHECK (
    reason IS NULL
    OR reason IN ('wrong', 'offensive', 'spam', 'other')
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

INSERT INTO reports_new (
  id,
  kind,
  reporter_id,
  region_id,
  candidate_id,
  reason,
  note,
  suggested_text,
  suggested_x,
  suggested_y,
  suggested_w,
  suggested_h,
  status,
  created_at,
  resolved_at,
  resolved_by
)
SELECT
  id,
  kind,
  reporter_id,
  region_id,
  candidate_id,
  CASE WHEN reason = 'machine' THEN 'wrong' ELSE reason END,
  note,
  suggested_text,
  suggested_x,
  suggested_y,
  suggested_w,
  suggested_h,
  status,
  created_at,
  resolved_at,
  resolved_by
FROM reports;

DROP TABLE reports;

ALTER TABLE reports_new RENAME TO reports;

CREATE UNIQUE INDEX reports_open_target ON reports (
  reporter_id,
  kind,
  region_id,
  IFNULL(candidate_id, '')
)
WHERE status = 'open';

CREATE INDEX reports_status_created ON reports (status, created_at, id);
CREATE INDEX reports_reporter_created ON reports (reporter_id, created_at);
