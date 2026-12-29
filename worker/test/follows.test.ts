import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import { FOLLOW_LIMIT } from '../src/follows';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord } from './helpers';

const workerEnv = getWorkerEnv();
const AUTHOR_TOKEN = 'follow-author-token';
const OTHER_TOKEN = 'follow-other-token';
const MOD_TOKEN = 'follow-mod-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function follow(
  userId: string,
  token: string | null,
  method: 'PUT' | 'DELETE' = 'PUT',
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/users/${userId}/follow`, { method, headers });
}

async function seed(): Promise<void> {
  const authorHash = await sha256Hex(AUTHOR_TOKEN);
  const otherHash = await sha256Hex(OTHER_TOKEN);
  const modHash = await sha256Hex(MOD_TOKEN);
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
    workerEnv.DB.prepare('DELETE FROM follows'),
    workerEnv.DB.prepare('DELETE FROM request_writes'),
    workerEnv.DB.prepare('DELETE FROM translation_requests'),
    workerEnv.DB.prepare('DELETE FROM display_name_changes'),
    workerEnv.DB.prepare('DELETE FROM profile_changes'),
    workerEnv.DB.prepare('DELETE FROM user_links'),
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
      `INSERT INTO users (id, username, email, password_hash, created_at, role, profile_visibility) VALUES
        ('user-author', 'user_author', 'author@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user', 'public'),
        ('user-other', 'user_other', 'other@example.com', 'test-hash', '2026-02-01T00:00:00.000Z', 'user', 'public'),
        ('user-private', 'user_private', 'private@example.com', 'test-hash', '2026-02-02T00:00:00.000Z', 'user', 'private'),
        ('user-mod', 'user_mod', 'mod@example.com', 'test-hash', '2026-03-01T00:00:00.000Z', 'moderator', 'public')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES
        (?, 'user-author', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-other', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-mod', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(authorHash, otherHash, modHash),
  ]);
}

describe('follow API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('follows and unfollows, including repeated calls', async () => {
    const first = await follow('user-other', AUTHOR_TOKEN);
    expect(first.status).toBe(200);
    expect(await readJson(first)).toEqual({ following: 0, followers: 1 });

    const again = await follow('user-other', AUTHOR_TOKEN);
    expect(again.status).toBe(200);
    expect(await readJson(again)).toEqual({ following: 0, followers: 1 });

    const unfollowed = await follow('user-other', AUTHOR_TOKEN, 'DELETE');
    expect(unfollowed.status).toBe(200);
    expect(await readJson(unfollowed)).toEqual({ following: 0, followers: 0 });

    const againUnfollow = await follow('user-other', AUTHOR_TOKEN, 'DELETE');
    expect(againUnfollow.status).toBe(200);
    expect(await readJson(againUnfollow)).toEqual({
      following: 0,
      followers: 0,
    });
  });

  it('rejects following yourself', async () => {
    const response = await follow('user-author', AUTHOR_TOKEN);
    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid' });
  });

  it('returns 404 for an unknown user', async () => {
    const response = await follow('missing-user', AUTHOR_TOKEN);
    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('rejects a signed-out follow', async () => {
    const response = await follow('user-other', null);
    expect(response.status).toBe(401);
    expect(await readJson(response)).toEqual({ error: 'unauthorized' });
  });

  it('hides a private profile from a normal user and lets a moderator follow', async () => {
    const blocked = await follow('user-private', AUTHOR_TOKEN);
    expect(blocked.status).toBe(403);
    expect(await readJson(blocked)).toEqual({ error: 'profile_private' });

    const allowed = await follow('user-private', MOD_TOKEN);
    expect(allowed.status).toBe(200);
    expect(readRecord(await readJson(allowed)).followers).toBe(1);
  });

  it('blocks a restricted user from following and still allows unfollow', async () => {
    expect((await follow('user-other', AUTHOR_TOKEN)).status).toBe(200);

    await workerEnv.DB.prepare(
      `UPDATE users SET banned_at = '2026-12-22T00:00:00.000Z' WHERE id = 'user-author'`,
    ).run();

    const blocked = await follow('user-mod', AUTHOR_TOKEN);
    expect(blocked.status).toBe(403);
    expect(readRecord(await readJson(blocked)).error).toBe('restricted');

    const unfollowed = await follow('user-other', AUTHOR_TOKEN, 'DELETE');
    expect(unfollowed.status).toBe(200);
    expect(await readJson(unfollowed)).toEqual({ following: 0, followers: 0 });
  });

  it('rejects a follow past the limit', async () => {
    const statements = [];
    for (let index = 0; index < FOLLOW_LIMIT; index += 1) {
      const id = `cap-${String(index).padStart(4, '0')}`;
      statements.push(
        workerEnv.DB.prepare(
          `INSERT INTO users (id, username, email, password_hash, created_at, profile_visibility)
           VALUES (?, ?, ?, 'test-hash', '2026-01-01T00:00:00.000Z', 'public')`,
        ).bind(id, id.replaceAll('-', '_'), `${id}@example.com`),
        workerEnv.DB.prepare(
          `INSERT INTO follows (follower_id, followee_id, created_at)
           VALUES ('user-author', ?, '2026-12-20T00:00:00.000Z')`,
        ).bind(id),
      );
    }
    await workerEnv.DB.batch(statements);

    const response = await follow('user-other', AUTHOR_TOKEN);
    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'too_many_follows' });
  });
});
