import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import {
  getWorkerEnv,
  readJson,
  readRecord,
  readRecordList,
  readString,
} from './helpers';

const workerEnv = getWorkerEnv();
const TOKEN = 'submit-session-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function postJson(
  path: string,
  body: unknown,
  token: string | null = TOKEN,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

async function seed(): Promise<void> {
  const tokenHash = await sha256Hex(TOKEN);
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
      `INSERT INTO users (id, username, email, password_hash, created_at) VALUES ('user-submit', 'user_submit', 'submit@example.com', 'test-hash', '2026-12-20T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES (?, 'user-submit', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(tokenHash),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at)
       VALUES ('333-r1', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z')`,
    ),
  ]);
}

describe('submissions API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('rejects a signed-out submit', async () => {
    const response = await postJson(
      '/v1/illusts/333/regions',
      {
        pageIndex: 0,
        box: { x: 0.2, y: 0.2, width: 0.2, height: 0.1 },
        original: 'テスト',
        flags: [],
      },
      null,
    );

    expect(response.status).toBe(401);
    expect(await readJson(response)).toEqual({ error: 'unauthorized' });
  });

  it('creates a region from the original text alone', async () => {
    const created = await postJson('/v1/illusts/333/regions', {
      pageIndex: 1,
      box: { x: 0.2, y: 0.3, width: 0.25, height: 0.1 },
      original: '  テスト  ',
      flags: ['no_translation'],
    });
    const body = readRecord(await readJson(created));
    const regionId = readString(body.regionId);

    expect(created.status).toBe(201);
    expect(body).not.toHaveProperty('candidateId');

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const list = readRecordList(await readJson(regions));
    expect(list.some((region) => region.id === regionId)).toBe(true);
    expect(list.find((region) => region.id === regionId)).toEqual({
      id: regionId,
      illustId: '333',
      pageIndex: 1,
      box: { x: 0.2, y: 0.3, width: 0.25, height: 0.1 },
      original: 'テスト',
      authorId: 'user-submit',
    });

    const translations = await fetchWorker(
      `/v1/illusts/333/regions/${regionId}/translations`,
    );
    expect(await readJson(translations)).toEqual([]);
  });

  it('stores line breaks in the original and translation', async () => {
    const created = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.2, y: 0.3, width: 0.25, height: 0.1 },
      original: 'こん\nにちは',
      flags: ['no_translation'],
    });
    const body = readRecord(await readJson(created));
    const regionId = readString(body.regionId);
    expect(created.status).toBe(201);

    const translated = await postJson(
      `/v1/illusts/333/regions/${regionId}/translations`,
      { language: 'en', text: 'Hello\nthere', flags: [] },
    );
    expect(translated.status).toBe(201);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const list = readRecordList(await readJson(regions));
    expect(list.find((region) => region.id === regionId)?.original).toBe(
      'こん\nにちは',
    );

    const translations = await fetchWorker(
      `/v1/illusts/333/regions/${regionId}/translations`,
    );
    expect(await readJson(translations)).toEqual([
      expect.objectContaining({ text: 'Hello\nthere' }),
    ]);
  });

  it('rejects a translation on the region create route', async () => {
    const response = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.4, y: 0.4, width: 0.2, height: 0.1 },
      original: 'ありがとう',
      translation: { language: 'en', text: 'Thank you' },
      flags: [],
    });

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_submission' });
  });

  it('adds a translation to an existing region', async () => {
    const created = await postJson(
      '/v1/illusts/333/regions/333-r1/translations',
      { language: 'es', text: 'Buenos días', flags: [] },
    );
    const body = readRecord(await readJson(created));

    expect(created.status).toBe(201);
    expect(body.regionId).toBe('333-r1');

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
    );
    expect(await readJson(translations)).toEqual([
      {
        id: body.candidateId,
        regionId: '333-r1',
        language: 'es',
        text: 'Buenos días',
        upvotes: 0,
        downvotes: 0,
        score: 0,
        authorId: 'user-submit',
        authorName: 'user_submit',
      },
    ]);
  });

  it('rejects a language outside the catalogue', async () => {
    const response = await postJson(
      '/v1/illusts/333/regions/333-r1/translations',
      { language: 'xx', text: 'Hello', flags: [] },
    );

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_submission' });
  });

  it('accepts a catalogue language beyond the old en, es, and pt picker', async () => {
    const created = await postJson(
      '/v1/illusts/333/regions/333-r1/translations',
      { language: 'fr', text: 'Bonjour', flags: [] },
    );
    const body = readRecord(await readJson(created));

    expect(created.status).toBe(201);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
    );
    expect(await readJson(translations)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: body.candidateId,
          language: 'fr',
          text: 'Bonjour',
        }),
      ]),
    );
  });

  it('returns 404 when the region is not on that illust', async () => {
    const response = await postJson(
      '/v1/illusts/333/regions/missing/translations',
      { language: 'en', text: 'Hello', flags: [] },
    );

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('rejects a box that leaves the image', async () => {
    const response = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.9, y: 0.1, width: 0.2, height: 0.1 },
      original: 'テスト',
      flags: [],
    });

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_submission' });
  });

  it('rejects empty original text', async () => {
    const response = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      original: '   ',
      flags: [],
    });

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_submission' });
  });

  it('stores known flags and drops unknown ones', async () => {
    const created = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.5, width: 0.2, height: 0.1 },
      original: 'フラグ',
      flags: ['long_text', 'spam', 'duplicate', 'long_text'],
    });
    const body = readRecord(await readJson(created));
    const regionId = readString(body.regionId);
    const row = await workerEnv.DB.prepare(
      `SELECT flags FROM regions WHERE id = ?`,
    )
      .bind(regionId)
      .first<{ flags: string }>();

    expect(created.status).toBe(201);
    const flags: unknown = JSON.parse(row?.flags ?? '[]');
    expect(flags).toEqual(['long_text', 'no_translation', 'duplicate']);
  });

  it('adds no_translation and long_text even when the client omits them', async () => {
    const original = `あ${'い'.repeat(300)}`;
    const created = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.6, width: 0.2, height: 0.1 },
      original,
      flags: [],
    });
    const body = readRecord(await readJson(created));
    const regionId = readString(body.regionId);
    const region = await workerEnv.DB.prepare(
      `SELECT flags FROM regions WHERE id = ?`,
    )
      .bind(regionId)
      .first<{ flags: string }>();

    expect(created.status).toBe(201);
    expect(JSON.parse(region?.flags ?? '[]')).toEqual([
      'long_text',
      'no_translation',
    ]);

    const translated = await postJson(
      `/v1/illusts/333/regions/${regionId}/translations`,
      { language: 'en', text: `A${'b'.repeat(300)}`, flags: [] },
    );
    const translatedBody = readRecord(await readJson(translated));
    const candidate = await workerEnv.DB.prepare(
      `SELECT flags FROM candidates WHERE id = ?`,
    )
      .bind(readString(translatedBody.candidateId))
      .first<{ flags: string }>();

    expect(translated.status).toBe(201);
    expect(JSON.parse(candidate?.flags ?? '[]')).toEqual(['long_text']);
  });

  it('saves post metadata with a new region', async () => {
    const created = await postJson('/v1/illusts/333/regions', {
      pageIndex: 1,
      box: { x: 0.2, y: 0.3, width: 0.25, height: 0.1 },
      original: 'テスト',
      flags: [],
      post: {
        title: '  Morning  ',
        artistName: '  Artist  ',
        artistId: '99',
        r18: true,
      },
    });
    expect(created.status).toBe(201);

    const row = await workerEnv.DB.prepare(
      `SELECT title, artist_name, artist_id, r18 FROM posts WHERE illust_id = ?`,
    )
      .bind('333')
      .first<{
        title: string;
        artist_name: string;
        artist_id: string | null;
        r18: number;
      }>();
    expect(row).toEqual({
      title: 'Morning',
      artist_name: 'Artist',
      artist_id: '99',
      r18: 1,
    });
  });

  it('rejects invalid post metadata on a region submit', async () => {
    const response = await postJson('/v1/illusts/333/regions', {
      pageIndex: 1,
      box: { x: 0.2, y: 0.3, width: 0.25, height: 0.1 },
      original: 'テスト',
      flags: [],
      post: { title: '', artistName: 'Artist', r18: false },
    });
    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_post' });

    const row = await workerEnv.DB.prepare(
      `SELECT illust_id FROM posts WHERE illust_id = ?`,
    )
      .bind('333')
      .first<{ illust_id: string }>();
    expect(row).toBeNull();
  });
});
