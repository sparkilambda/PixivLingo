import { describe, expect, it } from 'vitest';
import { fixturePosts } from '../../src/fixtures/posts';
import { seedSql } from '../scripts/seed-sql';

describe('seedSql', () => {
  it('inserts every fixture region and candidate', () => {
    const sql = seedSql();

    expect(sql.startsWith('DELETE FROM display_name_changes;')).toBe(true);
    expect(sql).toContain('DELETE FROM candidates;');
    expect(sql).toContain('DELETE FROM posts;');
    expect(sql).toContain('Fixture morning');
    expect(sql).toContain('seed-voter-up-1');
    expect(sql).toContain('seed_voter_up_1');
    expect(sql).toContain('password_hash');
    for (const post of fixturePosts) {
      for (const region of post.regions) {
        expect(sql).toContain(region.id);
        expect(sql).toContain(region.original);
      }
      for (const candidate of post.candidates) {
        expect(sql).toContain(candidate.id);
        expect(sql).toContain(candidate.text);
      }
    }
  });
});
