import { fixturePosts } from '../../src/fixtures/posts.ts';

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function fixtureUpvotes(candidate: object): number {
  if ('upvotes' in candidate && typeof candidate.upvotes === 'number') {
    return candidate.upvotes;
  }
  if ('score' in candidate && typeof candidate.score === 'number') {
    return candidate.score;
  }
  return 0;
}

function fixtureDownvotes(candidate: object): number {
  if ('downvotes' in candidate && typeof candidate.downvotes === 'number') {
    return candidate.downvotes;
  }
  return 0;
}

/** Build idempotent seed SQL from the same fixtures MockProvider serves. */
export function seedSql(createdAt = '2026-12-20T00:00:00.000Z'): string {
  const voterCreatedAt = '2026-01-01T00:00:00.000Z';
  const statements = [
    'DELETE FROM votes;',
    'DELETE FROM moderation_actions;',
    'DELETE FROM candidates;',
    'DELETE FROM regions;',
    `DELETE FROM users WHERE id LIKE 'seed-voter-%';`,
  ];

  let maxUp = 0;
  let maxDown = 0;
  for (const post of fixturePosts) {
    for (const candidate of post.candidates) {
      maxUp = Math.max(maxUp, fixtureUpvotes(candidate));
      maxDown = Math.max(maxDown, fixtureDownvotes(candidate));
    }
  }

  for (let index = 1; index <= maxUp; index += 1) {
    statements.push(
      `INSERT INTO users (id, email, created_at) VALUES (${sqlString(`seed-voter-up-${index}`)}, ${sqlString(`seed-voter-up-${index}@example.invalid`)}, ${sqlString(voterCreatedAt)});`,
    );
  }
  for (let index = 1; index <= maxDown; index += 1) {
    statements.push(
      `INSERT INTO users (id, email, created_at) VALUES (${sqlString(`seed-voter-down-${index}`)}, ${sqlString(`seed-voter-down-${index}@example.invalid`)}, ${sqlString(voterCreatedAt)});`,
    );
  }

  for (const post of fixturePosts) {
    for (const region of post.regions) {
      statements.push(
        `INSERT INTO regions (id, illust_id, page_index, x, y, width, height, original, created_at) VALUES (${sqlString(region.id)}, ${sqlString(region.illustId)}, ${region.pageIndex}, ${region.box.x}, ${region.box.y}, ${region.box.width}, ${region.box.height}, ${sqlString(region.original)}, ${sqlString(createdAt)});`,
      );
    }

    for (const candidate of post.candidates) {
      statements.push(
        `INSERT INTO candidates (id, region_id, language, text, author_id, created_at) VALUES (${sqlString(candidate.id)}, ${sqlString(candidate.regionId)}, ${sqlString(candidate.language)}, ${sqlString(candidate.text)}, ${sqlString(candidate.authorId)}, ${sqlString(createdAt)});`,
      );

      const upvotes = fixtureUpvotes(candidate);
      for (let index = 1; index <= upvotes; index += 1) {
        statements.push(
          `INSERT INTO votes (candidate_id, user_id, value, created_at, updated_at) VALUES (${sqlString(candidate.id)}, ${sqlString(`seed-voter-up-${index}`)}, 1, ${sqlString(createdAt)}, ${sqlString(createdAt)});`,
        );
      }
      const downvotes = fixtureDownvotes(candidate);
      for (let index = 1; index <= downvotes; index += 1) {
        statements.push(
          `INSERT INTO votes (candidate_id, user_id, value, created_at, updated_at) VALUES (${sqlString(candidate.id)}, ${sqlString(`seed-voter-down-${index}`)}, -1, ${sqlString(createdAt)}, ${sqlString(createdAt)});`,
        );
      }
    }
  }

  return `${statements.join('\n')}\n`;
}
