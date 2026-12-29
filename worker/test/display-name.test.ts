import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import { DISPLAY_NAME_RATE_LIMIT } from '../src/display-name';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord, readRecordList } from './helpers';

const workerEnv = getWorkerEnv();
const AUTHOR_TOKEN = 'display-author-token';
const OTHER_TOKEN = 'display-other-token';
const MOD_TOKEN = 'display-mod-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function putDisplayName(
  userId: string,
  displayName: unknown,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/users/${userId}/display-name`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ displayName }),
  });
}

async function seed(): Promise<void> {
  const authorHash = await sha256Hex(AUTHOR_TOKEN);
  const otherHash = await sha256Hex(OTHER_TOKEN);
  const modHash = await sha256Hex(MOD_TOKEN);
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
      `INSERT INTO users (id, username, email, password_hash, created_at, role) VALUES
        ('user-author', 'user_author', 'author@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user'),
        ('user-other', 'user_other', 'other@example.com', 'test-hash', '2026-02-01T00:00:00.000Z', 'user'),
        ('user-mod', 'user_mod', 'mod@example.com', 'test-hash', '2026-03-01T00:00:00.000Z', 'moderator')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES
        (?, 'user-author', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-other', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-mod', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(authorHash, otherHash, modHash),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
       VALUES
        ('333-r1', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z', 'user-author')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-own', '333-r1', 'en', 'Good morning', 'user-author', '2026-12-20T12:00:00.000Z'),
        ('333-c-seed', '333-r1', 'en', 'Morning', 'author-a', '2026-12-20T12:00:00.000Z')`,
    ),
  ]);
}

describe('display name API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('sets, keeps, and clears a display name', async () => {
    const set = await putDisplayName('user-author', '  Reader  ', AUTHOR_TOKEN);
    expect(set.status).toBe(200);
    expect(await readJson(set)).toEqual({ displayName: 'Reader' });

    const again = await putDisplayName('user-author', 'Reader', AUTHOR_TOKEN);
    expect(again.status).toBe(200);
    expect(await readJson(again)).toEqual({ displayName: 'Reader' });

    const changes = await workerEnv.DB.prepare(
      `SELECT COUNT(*) AS n FROM display_name_changes WHERE user_id = 'user-author'`,
    ).first<{ n: number }>();
    expect(changes?.n).toBe(1);

    const cleared = await putDisplayName('user-author', null, AUTHOR_TOKEN);
    expect(cleared.status).toBe(200);
    expect(await readJson(cleared)).toEqual({ displayName: null });
  });

  it('rejects a duplicate display name and a clash with another username', async () => {
    expect(
      (await putDisplayName('user-other', 'Taken Name', OTHER_TOKEN)).status,
    ).toBe(200);

    const duplicate = await putDisplayName(
      'user-author',
      'taken name',
      AUTHOR_TOKEN,
    );
    expect(duplicate.status).toBe(409);
    expect(await readJson(duplicate)).toEqual({ error: 'display_name_taken' });

    const usernameClash = await putDisplayName(
      'user-author',
      'user_other',
      AUTHOR_TOKEN,
    );
    expect(usernameClash.status).toBe(409);
    expect(await readJson(usernameClash)).toEqual({
      error: 'display_name_taken',
    });
  });

  it('lets a user pick a case variant of their own username', async () => {
    const response = await putDisplayName(
      'user-author',
      'User_Author',
      AUTHOR_TOKEN,
    );
    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual({ displayName: 'User_Author' });
  });

  it('forbids setting another user display name', async () => {
    const other = await putDisplayName('user-author', 'Nope', OTHER_TOKEN);
    expect(other.status).toBe(403);
    expect(await readJson(other)).toEqual({ error: 'forbidden' });

    const moderator = await putDisplayName('user-author', 'Nope', MOD_TOKEN);
    expect(moderator.status).toBe(403);
    expect(await readJson(moderator)).toEqual({ error: 'forbidden' });
  });

  it('rejects a restricted user', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET banned_at = '2026-12-22T00:00:00.000Z' WHERE id = 'user-author'`,
    ).run();

    const response = await putDisplayName(
      'user-author',
      'Reader',
      AUTHOR_TOKEN,
    );
    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({
      error: 'restricted',
      until: 'permanent',
    });
  });

  it('rejects an invalid name and a signed-out caller', async () => {
    const invalid = await putDisplayName('user-author', 'x', AUTHOR_TOKEN);
    expect(invalid.status).toBe(400);
    expect(await readJson(invalid)).toEqual({ error: 'invalid' });

    const signedOut = await putDisplayName('user-author', 'Reader', null);
    expect(signedOut.status).toBe(401);
    expect(await readJson(signedOut)).toEqual({ error: 'unauthorized' });
  });

  it('rejects the sixth change in an hour', async () => {
    const now = new Date().toISOString();
    for (let index = 0; index < DISPLAY_NAME_RATE_LIMIT; index += 1) {
      await workerEnv.DB.prepare(
        `INSERT INTO display_name_changes (user_id, at) VALUES ('user-author', ?)`,
      )
        .bind(now)
        .run();
    }

    const response = await putDisplayName(
      'user-author',
      'Reader',
      AUTHOR_TOKEN,
    );
    expect(response.status).toBe(429);
    expect(await readJson(response)).toEqual({ error: 'rate_limited' });
  });

  it('returns the display name, username, or author id on translation reads', async () => {
    expect(
      (await putDisplayName('user-author', 'Public Name', AUTHOR_TOKEN)).status,
    ).toBe(200);

    const named = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
    );
    const namedBody = readRecordList(await readJson(named));
    expect(
      namedBody.find((candidate) => candidate.id === '333-c-own')?.authorName,
    ).toBe('Public Name');
    expect(
      namedBody.find((candidate) => candidate.id === '333-c-seed')?.authorName,
    ).toBe('author-a');

    expect(
      (await putDisplayName('user-author', null, AUTHOR_TOKEN)).status,
    ).toBe(200);
    const fallback = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
    );
    const fallbackBody = readRecordList(await readJson(fallback));
    expect(
      fallbackBody.find((candidate) => candidate.id === '333-c-own')
        ?.authorName,
    ).toBe('user_author');
  });

  it('returns the display name on the profile', async () => {
    expect(
      (await putDisplayName('user-author', 'Public Name', AUTHOR_TOKEN)).status,
    ).toBe(200);

    const response = await fetchWorker('/v1/users/user-author/profile', {
      headers: { Authorization: `Bearer ${AUTHOR_TOKEN}` },
    });
    const body = readRecord(await readJson(response));
    expect(body.displayName).toBe('Public Name');
    expect(body.username).toBe('user_author');
  });
});
