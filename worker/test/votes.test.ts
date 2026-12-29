import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import { wilsonLowerBound } from '../../src/lib/ranking';
import { getWorkerEnv, readJson, readRecordList } from './helpers';

const workerEnv = getWorkerEnv();
const TOKEN = 'vote-session-token';
const YOUNG_TOKEN = 'vote-young-token';
const AUTHOR_TOKEN = 'vote-author-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function putVote(
  candidateId: string,
  value: unknown,
  token: string | null = TOKEN,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/candidates/${candidateId}/vote`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ value }),
  });
}

async function deleteVote(
  candidateId: string,
  token: string | null = TOKEN,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/candidates/${candidateId}/vote`, {
    method: 'DELETE',
    headers,
  });
}

async function seed(): Promise<void> {
  const tokenHash = await sha256Hex(TOKEN);
  const youngHash = await sha256Hex(YOUNG_TOKEN);
  const authorHash = await sha256Hex(AUTHOR_TOKEN);
  const now = new Date().toISOString();
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM request_writes'),
    workerEnv.DB.prepare('DELETE FROM translation_requests'),
    workerEnv.DB.prepare('DELETE FROM display_name_changes'),
    workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
    workerEnv.DB.prepare('DELETE FROM follows'),
    workerEnv.DB.prepare('DELETE FROM vote_writes'),
    workerEnv.DB.prepare('DELETE FROM votes'),
    workerEnv.DB.prepare('DELETE FROM moderation_actions'),
    workerEnv.DB.prepare('DELETE FROM reports'),
    workerEnv.DB.prepare('DELETE FROM candidates'),
    workerEnv.DB.prepare('DELETE FROM regions'),
    workerEnv.DB.prepare('DELETE FROM posts'),
    workerEnv.DB.prepare('DELETE FROM sessions'),
    workerEnv.DB.prepare('DELETE FROM users'),
    workerEnv.DB.prepare(
      `INSERT INTO users (id, username, email, password_hash, created_at) VALUES
        ('user-vote', 'user_vote', 'vote@example.com', 'test-hash', '2026-01-01T00:00:00.000Z'),
        ('user-young', 'user_young', 'young@example.com', 'test-hash', ?),
        ('user-author', 'user_author', 'author@example.com', 'test-hash', '2026-01-01T00:00:00.000Z')`,
    ).bind(now),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES
        (?, 'user-vote', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-young', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-author', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(tokenHash, youngHash, authorHash),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at)
       VALUES ('333-r1', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-own', '333-r1', 'en', 'Mine', 'user-author', '2026-12-20T00:00:00.000Z'),
        ('333-c-a', '333-r1', 'en', 'Alpha', 'author-a', '2026-12-20T00:00:00.000Z'),
        ('333-c-b', '333-r1', 'en', 'Beta', 'author-b', '2026-12-20T00:00:00.000Z')`,
    ),
  ]);
}

describe('votes API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('rejects a signed-out vote', async () => {
    const response = await putVote('333-c-a', 1, null);

    expect(response.status).toBe(401);
    expect(await readJson(response)).toEqual({ error: 'unauthorized' });
  });

  it('rejects a vote on your own candidate', async () => {
    const response = await putVote('333-c-own', 1, AUTHOR_TOKEN);

    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'own_candidate' });
  });

  it('returns 404 for an unknown candidate', async () => {
    const response = await putVote('missing', 1);

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('keeps one row when a vote changes and flips the counts', async () => {
    expect((await putVote('333-c-a', 1)).status).toBe(200);
    const changed = await putVote('333-c-a', -1);
    expect(changed.status).toBe(200);
    expect(await readJson(changed)).toEqual({ counted: true });

    const rows = await workerEnv.DB.prepare(
      `SELECT value FROM votes WHERE candidate_id = ? AND user_id = ?`,
    )
      .bind('333-c-a', 'user-vote')
      .all<{ value: number }>();
    expect(rows.results).toEqual([{ value: -1 }]);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
      { headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    const body = readRecordList(await readJson(translations));
    const voted = body.find((candidate) => candidate.id === '333-c-a');
    expect(voted).toMatchObject({
      upvotes: 0,
      downvotes: 1,
      myVote: -1,
    });
  });

  it('removes the row when a vote is cleared', async () => {
    await putVote('333-c-a', 1);
    const cleared = await deleteVote('333-c-a');
    expect(cleared.status).toBe(204);

    const row = await workerEnv.DB.prepare(
      `SELECT value FROM votes WHERE candidate_id = ? AND user_id = ?`,
    )
      .bind('333-c-a', 'user-vote')
      .first();
    expect(row).toBeNull();
  });

  it('stores a young account vote without counting it', async () => {
    const voted = await putVote('333-c-a', 1, YOUNG_TOKEN);
    expect(voted.status).toBe(200);
    expect(await readJson(voted)).toEqual({ counted: false });

    const stored = await workerEnv.DB.prepare(
      `SELECT value FROM votes WHERE candidate_id = ? AND user_id = ?`,
    )
      .bind('333-c-a', 'user-young')
      .first<{ value: number }>();
    expect(stored?.value).toBe(1);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
    );
    const body = readRecordList(await readJson(translations));
    expect(body.find((candidate) => candidate.id === '333-c-a')?.upvotes).toBe(
      0,
    );
  });

  it('rejects the 61st vote write in an hour', async () => {
    const now = new Date().toISOString();
    for (let index = 0; index < 60; index += 1) {
      const id = `rate-c-${index}`;
      await workerEnv.DB.batch([
        workerEnv.DB.prepare(
          `INSERT INTO candidates
            (id, region_id, language, text, author_id, created_at)
           VALUES (?, '333-r1', 'en', 'Rate', 'author-a', '2026-12-20T00:00:00.000Z')`,
        ).bind(id),
        workerEnv.DB.prepare(
          `INSERT INTO vote_writes (user_id, at) VALUES ('user-vote', ?)`,
        ).bind(now),
      ]);
    }

    const response = await putVote('333-c-a', 1);
    expect(response.status).toBe(429);
    expect(await readJson(response)).toEqual({ error: 'rate_limited' });
  });

  it('counts a cleared vote toward the hourly limit', async () => {
    const now = new Date().toISOString();
    for (let index = 0; index < 60; index += 1) {
      await workerEnv.DB.prepare(
        `INSERT INTO vote_writes (user_id, at) VALUES ('user-vote', ?)`,
      )
        .bind(now)
        .run();
    }

    const cleared = await deleteVote('333-c-a');
    expect(cleared.status).toBe(429);
    expect(await readJson(cleared)).toEqual({ error: 'rate_limited' });
  });

  it('orders reads by score and includes myVote only with a token', async () => {
    await putVote('333-c-a', 1);
    await putVote('333-c-b', -1);

    const signedOut = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
    );
    const signedOutBody = readRecordList(await readJson(signedOut));
    expect(signedOutBody.map((candidate) => candidate.id)).toEqual([
      '333-c-a',
      '333-c-own',
      '333-c-b',
    ]);
    expect(signedOutBody[0]?.score).toBeCloseTo(wilsonLowerBound(1, 0));
    expect(signedOutBody[0]).not.toHaveProperty('myVote');

    const signedIn = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
      { headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    const signedInBody = readRecordList(await readJson(signedIn));
    expect(
      signedInBody.find((candidate) => candidate.id === '333-c-a')?.myVote,
    ).toBe(1);
    expect(
      signedInBody.find((candidate) => candidate.id === '333-c-b')?.myVote,
    ).toBe(-1);
    expect(
      signedInBody.find((candidate) => candidate.id === '333-c-own')?.myVote,
    ).toBeNull();

    const invalid = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
      { headers: { Authorization: 'Bearer not-a-session' } },
    );
    expect(invalid.status).toBe(200);
    const invalidBody = readRecordList(await readJson(invalid));
    expect(invalidBody[0]).not.toHaveProperty('myVote');
  });
});
