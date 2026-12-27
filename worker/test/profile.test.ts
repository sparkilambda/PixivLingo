import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import { PROFILE_ACTIVITY_LIMIT } from '../src/profile';
import {
  getWorkerEnv,
  readJson,
  readRecord,
  readRecordList,
  readString,
} from './helpers';

const workerEnv = getWorkerEnv();
const AUTHOR_TOKEN = 'profile-author-token';
const OTHER_TOKEN = 'profile-other-token';
const MOD_TOKEN = 'profile-mod-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function getProfile(
  userId: string,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/users/${userId}/profile`, { headers });
}

async function seed(): Promise<void> {
  const authorHash = await sha256Hex(AUTHOR_TOKEN);
  const otherHash = await sha256Hex(OTHER_TOKEN);
  const modHash = await sha256Hex(MOD_TOKEN);
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM request_writes'),
    workerEnv.DB.prepare('DELETE FROM translation_requests'),
    workerEnv.DB.prepare('DELETE FROM display_name_changes'),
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
        (id, illust_id, page_index, x, y, width, height, original, created_at, author_id, deleted_at, deleted_by)
       VALUES
        ('333-r-own', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z', 'user-author', NULL, NULL),
        ('333-r-later', '333', 0, 0.5, 0.08, 0.3, 0.1, 'こんにちは', '2026-12-21T00:00:00.000Z', 'user-author', NULL, NULL),
        ('333-r-deleted', '333', 0, 0.2, 0.4, 0.4, 0.12, '削除', '2026-12-19T00:00:00.000Z', 'user-author', '2026-12-22T00:00:00.000Z', 'user-mod'),
        ('333-r-other', '333', 1, 0.2, 0.5, 0.3, 0.1, 'ありがとう', '2026-12-20T00:00:00.000Z', 'user-other', NULL, NULL)`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at, deleted_at, deleted_by)
       VALUES
        ('333-c-own', '333-r-own', 'en', 'Good morning', 'user-author', '2026-12-20T12:00:00.000Z', NULL, NULL),
        ('333-c-later', '333-r-later', 'en', 'Hello', 'user-author', '2026-12-21T12:00:00.000Z', NULL, NULL),
        ('333-c-deleted', '333-r-own', 'en', 'Deleted', 'user-author', '2026-12-20T13:00:00.000Z', '2026-12-22T00:00:00.000Z', 'user-mod'),
        ('333-c-on-deleted-region', '333-r-deleted', 'en', 'Hidden', 'user-author', '2026-12-19T12:00:00.000Z', NULL, NULL),
        ('333-c-other', '333-r-other', 'en', 'Thank you', 'user-other', '2026-12-20T00:00:00.000Z', NULL, NULL)`,
    ),
  ]);
}

describe('profile API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('returns the signed-in user their own profile', async () => {
    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));

    expect(response.status).toBe(200);
    expect(body).toEqual({
      id: 'user-author',
      username: 'user_author',
      displayName: null,
      role: 'user',
      joinedAt: '2026-01-01T00:00:00.000Z',
      counts: { regions: 2, translations: 2 },
      restriction: null,
      activity: [
        {
          kind: 'translation',
          id: '333-c-later',
          illustId: '333',
          regionId: '333-r-later',
          language: 'en',
          text: 'Hello',
          createdAt: '2026-12-21T12:00:00.000Z',
        },
        {
          kind: 'region',
          id: '333-r-later',
          illustId: '333',
          regionId: '333-r-later',
          text: 'こんにちは',
          createdAt: '2026-12-21T00:00:00.000Z',
        },
        {
          kind: 'translation',
          id: '333-c-own',
          illustId: '333',
          regionId: '333-r-own',
          language: 'en',
          text: 'Good morning',
          createdAt: '2026-12-20T12:00:00.000Z',
        },
        {
          kind: 'region',
          id: '333-r-own',
          illustId: '333',
          regionId: '333-r-own',
          text: 'おはよう',
          createdAt: '2026-12-20T00:00:00.000Z',
        },
      ],
    });
    expect(body).not.toHaveProperty('email');
  });

  it('lets a moderator read another user profile', async () => {
    const response = await getProfile('user-author', MOD_TOKEN);
    const body = readRecord(await readJson(response));

    expect(response.status).toBe(200);
    expect(body.username).toBe('user_author');
    expect(body.counts).toEqual({ regions: 2, translations: 2 });
  });

  it('forbids another signed-in user from reading a profile', async () => {
    const response = await getProfile('user-author', OTHER_TOKEN);

    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'forbidden' });
  });

  it('forbids a regular user from probing an unknown id', async () => {
    const response = await getProfile('missing-user', OTHER_TOKEN);

    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'forbidden' });
  });

  it('rejects a signed-out caller', async () => {
    const response = await getProfile('user-author', null);

    expect(response.status).toBe(401);
    expect(await readJson(response)).toEqual({ error: 'unauthorized' });
  });

  it('returns 404 when a moderator asks for an unknown user', async () => {
    const response = await getProfile('missing-user', MOD_TOKEN);

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('omits deleted rows from counts and activity', async () => {
    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));
    const activity = readRecordList(body.activity);

    expect(body.counts).toEqual({ regions: 2, translations: 2 });
    expect(activity.map((item) => item.id)).toEqual([
      '333-c-later',
      '333-r-later',
      '333-c-own',
      '333-r-own',
    ]);
  });

  it('includes the current restriction', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET banned_at = '2026-12-22T00:00:00.000Z' WHERE id = 'user-author'`,
    ).run();

    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));

    expect(body.restriction).toEqual({ until: 'permanent' });
  });

  it('limits activity to the newest items', async () => {
    const statements = [];
    for (let index = 0; index < PROFILE_ACTIVITY_LIMIT + 3; index += 1) {
      const id = `extra-r-${String(index).padStart(2, '0')}`;
      statements.push(
        workerEnv.DB.prepare(
          `INSERT INTO regions
            (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
           VALUES (?, '333', 0, 0.1, 0.1, 0.2, 0.1, ?, ?, 'user-author')`,
        ).bind(
          id,
          `text-${index}`,
          `2026-12-22T00:${String(index).padStart(2, '0')}:00.000Z`,
        ),
      );
    }
    await workerEnv.DB.batch(statements);

    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));
    const activity = readRecordList(body.activity);

    expect(activity).toHaveLength(PROFILE_ACTIVITY_LIMIT);
    expect(readString(activity[0]?.id)).toBe('extra-r-22');
    expect(activity.at(-1)?.id).toBe('extra-r-03');
    expect(body.counts).toEqual({
      regions: 2 + PROFILE_ACTIVITY_LIMIT + 3,
      translations: 2,
    });
  });
});
