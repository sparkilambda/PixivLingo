import { beforeEach, describe, expect, it } from 'vitest';
import { REQUEST_RATE_LIMIT } from '../../src/lib/types';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord } from './helpers';

const workerEnv = getWorkerEnv();
const TOKEN = 'request-session-token';
const OTHER_TOKEN = 'request-other-token';
const RESTRICTED_TOKEN = 'request-restricted-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function getRequest(
  illustId: string,
  token: string | null = null,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/illusts/${illustId}/request`, { headers });
}

async function putRequest(
  illustId: string,
  language: unknown,
  token: string | null = TOKEN,
  post?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const body: Record<string, unknown> = { language };
  if (post !== undefined) {
    body.post = post;
  }
  return fetchWorker(`/v1/illusts/${illustId}/request`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });
}

async function deleteRequest(
  illustId: string,
  token: string | null = TOKEN,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/illusts/${illustId}/request`, {
    method: 'DELETE',
    headers,
  });
}

async function seed(): Promise<void> {
  const tokenHash = await sha256Hex(TOKEN);
  const otherHash = await sha256Hex(OTHER_TOKEN);
  const restrictedHash = await sha256Hex(RESTRICTED_TOKEN);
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
      `INSERT INTO users
        (id, username, email, password_hash, created_at, banned_at) VALUES
        ('user-request', 'user_request', 'request@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', NULL),
        ('user-other', 'user_other', 'other@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', NULL),
        ('user-restricted', 'user_restricted', 'restricted@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES
        (?, 'user-request', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-other', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-restricted', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(tokenHash, otherHash, restrictedHash),
  ]);
}

describe('translation requests API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('returns empty counts when signed out', async () => {
    const response = await getRequest('111');
    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual({ counts: {}, mine: null });
  });

  it('stores a request and a second delete clears it', async () => {
    const created = await putRequest('111', 'en');
    expect(created.status).toBe(200);
    expect(await readJson(created)).toEqual({
      counts: { en: 1 },
      mine: 'en',
    });

    const signedOut = await getRequest('111');
    expect(await readJson(signedOut)).toEqual({
      counts: { en: 1 },
      mine: null,
    });

    const cleared = await deleteRequest('111');
    expect(cleared.status).toBe(200);
    expect(await readJson(cleared)).toEqual({ counts: {}, mine: null });
  });

  it('moves the count when the language changes', async () => {
    await putRequest('111', 'en');
    const moved = await putRequest('111', 'es');
    expect(moved.status).toBe(200);
    expect(await readJson(moved)).toEqual({
      counts: { es: 1 },
      mine: 'es',
    });

    const rows = await workerEnv.DB.prepare(
      `SELECT language FROM translation_requests WHERE illust_id = ? AND user_id = ?`,
    )
      .bind('111', 'user-request')
      .all<{ language: string }>();
    expect(rows.results).toEqual([{ language: 'es' }]);
  });

  it('counts two users separately per language', async () => {
    await putRequest('111', 'en');
    await putRequest('111', 'es', OTHER_TOKEN);

    const response = await getRequest('111', TOKEN);
    expect(await readJson(response)).toEqual({
      counts: { en: 1, es: 1 },
      mine: 'en',
    });
  });

  it('rejects an unknown or Japanese language', async () => {
    const unknown = await putRequest('111', 'xx');
    expect(unknown.status).toBe(400);
    expect(await readJson(unknown)).toEqual({ error: 'invalid_language' });

    const japanese = await putRequest('111', 'ja');
    expect(japanese.status).toBe(400);
    expect(await readJson(japanese)).toEqual({ error: 'invalid_language' });
  });

  it('rejects a signed-out write', async () => {
    const put = await putRequest('111', 'en', null);
    expect(put.status).toBe(401);
    expect(await readJson(put)).toEqual({ error: 'unauthorized' });

    const cleared = await deleteRequest('111', null);
    expect(cleared.status).toBe(401);
    expect(await readJson(cleared)).toEqual({ error: 'unauthorized' });
  });

  it('lets a restricted user request a translation', async () => {
    const response = await putRequest('111', 'pt', RESTRICTED_TOKEN);
    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual({
      counts: { pt: 1 },
      mine: 'pt',
    });
  });

  it('rejects the 61st request write in an hour', async () => {
    const now = new Date().toISOString();
    for (let index = 0; index < REQUEST_RATE_LIMIT; index += 1) {
      await workerEnv.DB.prepare(
        `INSERT INTO request_writes (user_id, at) VALUES ('user-request', ?)`,
      )
        .bind(now)
        .run();
    }

    const response = await putRequest('111', 'en');
    expect(response.status).toBe(429);
    expect(await readJson(response)).toEqual({ error: 'rate_limited' });
  });

  it('rejects an invalid illust id', async () => {
    const response = await getRequest('abc');
    expect(response.status).toBe(400);
    expect(readRecord(await readJson(response))).toEqual({
      error: 'invalid_illust_id',
    });
  });

  it('saves post metadata with a request', async () => {
    const created = await putRequest('111', 'en', TOKEN, {
      title: 'Hello',
      artistName: 'Artist',
      artistId: '99',
      r18: false,
    });
    expect(created.status).toBe(200);

    const row = await workerEnv.DB.prepare(
      `SELECT title, artist_name, artist_id, r18 FROM posts WHERE illust_id = ?`,
    )
      .bind('111')
      .first<{
        title: string;
        artist_name: string;
        artist_id: string | null;
        r18: number;
      }>();
    expect(row).toEqual({
      title: 'Hello',
      artist_name: 'Artist',
      artist_id: '99',
      r18: 0,
    });
  });

  it('does not save post metadata when a request is cleared', async () => {
    await putRequest('111', 'en', TOKEN, {
      title: 'Hello',
      artistName: 'Artist',
      r18: false,
    });
    const cleared = await deleteRequest('111');
    expect(cleared.status).toBe(200);

    const row = await workerEnv.DB.prepare(
      `SELECT title FROM posts WHERE illust_id = ?`,
    )
      .bind('111')
      .first<{ title: string }>();
    expect(row).toEqual({ title: 'Hello' });
  });

  it('rejects invalid post metadata on a request', async () => {
    const response = await putRequest('111', 'en', TOKEN, {
      title: 'Hello',
      artistName: '',
      r18: false,
    });
    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_post' });
  });
});
