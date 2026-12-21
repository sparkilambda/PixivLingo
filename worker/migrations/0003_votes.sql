CREATE TABLE votes (
  candidate_id TEXT NOT NULL REFERENCES candidates (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  value INTEGER NOT NULL CHECK (value IN (-1, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (candidate_id, user_id)
);

CREATE INDEX votes_user_updated ON votes (user_id, updated_at);

DROP INDEX candidates_region_score_id;
ALTER TABLE candidates DROP COLUMN score;
CREATE INDEX candidates_region_id ON candidates (region_id);
