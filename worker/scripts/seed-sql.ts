import { fixturePosts } from '../../src/fixtures/posts.ts';

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** Build idempotent seed SQL from the same fixtures MockProvider serves. */
export function seedSql(createdAt = '2026-12-20T00:00:00.000Z'): string {
  const statements = ['DELETE FROM candidates;', 'DELETE FROM regions;'];

  for (const post of fixturePosts) {
    for (const region of post.regions) {
      statements.push(
        `INSERT INTO regions (id, illust_id, page_index, x, y, width, height, original, created_at) VALUES (${sqlString(region.id)}, ${sqlString(region.illustId)}, ${region.pageIndex}, ${region.box.x}, ${region.box.y}, ${region.box.width}, ${region.box.height}, ${sqlString(region.original)}, ${sqlString(createdAt)});`,
      );
    }

    for (const candidate of post.candidates) {
      statements.push(
        `INSERT INTO candidates (id, region_id, language, text, score, author_id, created_at) VALUES (${sqlString(candidate.id)}, ${sqlString(candidate.regionId)}, ${sqlString(candidate.language)}, ${sqlString(candidate.text)}, ${candidate.score}, ${sqlString(candidate.authorId)}, ${sqlString(createdAt)});`,
      );
    }
  }

  return `${statements.join('\n')}\n`;
}
