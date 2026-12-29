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

/** Not a sign-in password. The plaintext was discarded when this hash was made. */
const SEED_PASSWORD_HASH =
  'pbkdf2-sha256$100000$y1OVtjL9T7KugeeNkCEMEQ==$Yy0WumYHSS/lYUJCX1ihKPvuc2nKbzJJuSCFH4JN36Q=';

function seedUsername(id: string): string {
  return id.replaceAll('-', '_');
}

/** Build idempotent seed SQL from the same fixtures MockProvider serves. */
export function seedSql(createdAt = '2026-12-20T00:00:00.000Z'): string {
  const voterCreatedAt = '2026-01-01T00:00:00.000Z';
  const statements = [
    'DELETE FROM display_name_changes;',
    'DELETE FROM vote_writes;',
    'DELETE FROM votes;',
    'DELETE FROM moderation_actions;',
    'DELETE FROM reports;',
    'DELETE FROM candidates;',
    'DELETE FROM regions;',
    'DELETE FROM posts;',
    `DELETE FROM request_writes WHERE user_id LIKE 'seed-voter-%';`,
    `DELETE FROM translation_requests WHERE user_id LIKE 'seed-voter-%';`,
    `DELETE FROM achievement_unlocks WHERE user_id LIKE 'seed-voter-%';`,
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
      `INSERT INTO users (id, username, email, password_hash, created_at) VALUES (${sqlString(`seed-voter-up-${index}`)}, ${sqlString(seedUsername(`seed-voter-up-${index}`))}, ${sqlString(`seed-voter-up-${index}@example.invalid`)}, ${sqlString(SEED_PASSWORD_HASH)}, ${sqlString(voterCreatedAt)});`,
    );
  }
  for (let index = 1; index <= maxDown; index += 1) {
    statements.push(
      `INSERT INTO users (id, username, email, password_hash, created_at) VALUES (${sqlString(`seed-voter-down-${index}`)}, ${sqlString(seedUsername(`seed-voter-down-${index}`))}, ${sqlString(`seed-voter-down-${index}@example.invalid`)}, ${sqlString(SEED_PASSWORD_HASH)}, ${sqlString(voterCreatedAt)});`,
    );
  }

  for (const post of fixturePosts) {
    statements.push(
      `INSERT INTO posts (illust_id, title, artist_name, artist_id, r18, updated_at) VALUES (${sqlString(post.illustId)}, ${sqlString(post.post.title)}, ${sqlString(post.post.artistName)}, ${post.post.artistId ? sqlString(post.post.artistId) : 'NULL'}, ${post.post.r18 ? 1 : 0}, ${sqlString(createdAt)});`,
    );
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
