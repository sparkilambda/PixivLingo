CREATE TABLE achievement_unlocks (
  user_id TEXT NOT NULL REFERENCES users (id),
  achievement TEXT NOT NULL,
  level INTEGER NOT NULL,
  unlocked_at TEXT NOT NULL,
  source_id TEXT,
  PRIMARY KEY (user_id, achievement, level)
);

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'regions', 1, created_at, id
FROM (
  SELECT id, author_id, created_at,
    ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
  FROM regions
  WHERE deleted_at IS NULL
    AND author_id IS NOT NULL
    AND author_id IN (SELECT id FROM users)
)
WHERE n = 1;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'regions', 2, created_at, id
FROM (
  SELECT id, author_id, created_at,
    ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
  FROM regions
  WHERE deleted_at IS NULL
    AND author_id IS NOT NULL
    AND author_id IN (SELECT id FROM users)
)
WHERE n = 10;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'regions', 3, created_at, id
FROM (
  SELECT id, author_id, created_at,
    ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
  FROM regions
  WHERE deleted_at IS NULL
    AND author_id IS NOT NULL
    AND author_id IN (SELECT id FROM users)
)
WHERE n = 50;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'regions', 4, created_at, id
FROM (
  SELECT id, author_id, created_at,
    ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
  FROM regions
  WHERE deleted_at IS NULL
    AND author_id IS NOT NULL
    AND author_id IN (SELECT id FROM users)
)
WHERE n = 100;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'regions', 5, created_at, id
FROM (
  SELECT id, author_id, created_at,
    ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
  FROM regions
  WHERE deleted_at IS NULL
    AND author_id IS NOT NULL
    AND author_id IN (SELECT id FROM users)
)
WHERE n = 500;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'translations', 1, created_at, id
FROM (
  SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
    ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND c.author_id IN (SELECT id FROM users)
)
WHERE n = 1;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'translations', 2, created_at, id
FROM (
  SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
    ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND c.author_id IN (SELECT id FROM users)
)
WHERE n = 10;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'translations', 3, created_at, id
FROM (
  SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
    ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND c.author_id IN (SELECT id FROM users)
)
WHERE n = 50;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'translations', 4, created_at, id
FROM (
  SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
    ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND c.author_id IN (SELECT id FROM users)
)
WHERE n = 100;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'translations', 5, created_at, id
FROM (
  SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
    ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND c.author_id IN (SELECT id FROM users)
)
WHERE n = 500;

INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
SELECT author_id, 'translations', 6, created_at, id
FROM (
  SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
    ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND c.author_id IN (SELECT id FROM users)
)
WHERE n = 1000;
