import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecordList } from './helpers';

const workerEnv = getWorkerEnv();

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function seed(): Promise<void> {
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM votes'),
    workerEnv.DB.prepare('DELETE FROM reports'),
    workerEnv.DB.prepare('DELETE FROM candidates'),
    workerEnv.DB.prepare('DELETE FROM regions'),
    workerEnv.DB.prepare('DELETE FROM posts'),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at)
       VALUES
        ('333-r3', '333', 2, 0.2, 0.4, 0.4, 0.12, 'ありがとう', '2026-12-20T00:00:00.000Z'),
        ('333-r1', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z'),
        ('333-r2', '333', 0, 0.55, 0.7, 0.3, 0.1, 'さようなら', '2026-12-20T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-r2-en-b', '333-r2', 'en', 'Goodbye', 'author-b', '2026-12-20T00:00:00.000Z'),
        ('333-c-r2-en-a', '333-r2', 'en', 'Farewell', 'author-a', '2026-12-20T00:00:00.000Z'),
        ('333-c-r1-en', '333-r1', 'en', 'Good morning', 'author-a', '2026-12-20T00:00:00.000Z')`,
    ),
  ]);
}

describe('regions API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('returns regions ordered by page then id', async () => {
    const response = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(response));

    expect(response.status).toBe(200);
    expect(body.map((region) => region.id)).toEqual([
      '333-r1',
      '333-r2',
      '333-r3',
    ]);
    expect(body[0]).toEqual({
      id: '333-r1',
      illustId: '333',
      pageIndex: 0,
      box: { x: 0.1, y: 0.08, width: 0.35, height: 0.12 },
      original: 'おはよう',
      authorId: null,
    });
  });

  it('returns an empty list for an unknown illust', async () => {
    const response = await fetchWorker('/v1/illusts/999/regions');

    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual([]);
  });

  it('rejects a non-numeric illust id', async () => {
    const response = await fetchWorker('/v1/illusts/abc/regions');

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_illust_id' });
  });

  it('returns translations ordered by score then id', async () => {
    const response = await fetchWorker(
      '/v1/illusts/333/regions/333-r2/translations',
    );
    const body = readRecordList(await readJson(response));

    expect(response.status).toBe(200);
    expect(body.map((candidate) => candidate.id)).toEqual([
      '333-c-r2-en-a',
      '333-c-r2-en-b',
    ]);
    expect(body[0]).toEqual({
      id: '333-c-r2-en-a',
      regionId: '333-r2',
      language: 'en',
      text: 'Farewell',
      upvotes: 0,
      downvotes: 0,
      score: 0,
      authorId: 'author-a',
      authorName: 'author-a',
    });
    expect(body[0]).not.toHaveProperty('authorRestriction');
  });

  it('returns 404 for an unknown region', async () => {
    const response = await fetchWorker(
      '/v1/illusts/333/regions/missing/translations',
    );

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('attaches the top preview per requested language', async () => {
    await workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-r2-es', '333-r2', 'es', 'Adiós', 'author-c', '2026-12-20T00:00:00.000Z'),
        ('333-c-r1-en-low', '333-r1', 'en', 'Morning', 'author-b', '2026-12-20T00:00:00.000Z')`,
    ).run();

    const response = await fetchWorker(
      '/v1/illusts/333/regions?languages=es,en,xx,en',
    );
    const body = readRecordList(await readJson(response));

    expect(response.status).toBe(200);
    expect(body[0]).toMatchObject({
      id: '333-r1',
      previews: [{ id: '333-c-r1-en', language: 'en', text: 'Good morning' }],
    });
    expect(body[1]).toMatchObject({
      id: '333-r2',
      previews: [
        { id: '333-c-r2-es', language: 'es', text: 'Adiós' },
        { id: '333-c-r2-en-a', language: 'en', text: 'Farewell' },
      ],
    });
    expect(body[2]).toMatchObject({
      id: '333-r3',
      previews: [],
    });
  });

  it('skips a deleted candidate when building previews', async () => {
    await workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at, deleted_at)
       VALUES
        ('333-c-r1-en-deleted', '333-r1', 'en', 'Deleted morning', 'author-z', '2026-12-20T00:00:00.000Z', '2026-12-21T00:00:00.000Z')`,
    ).run();

    const response = await fetchWorker('/v1/illusts/333/regions?languages=en');
    const body = readRecordList(await readJson(response));

    expect(body[0]).toMatchObject({
      id: '333-r1',
      previews: [{ id: '333-c-r1-en', language: 'en', text: 'Good morning' }],
    });
  });

  it('omits previews when languages is missing', async () => {
    const response = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(response));

    expect(body[0]).not.toHaveProperty('previews');
  });

  it('returns 401 for an unsigned write and 405 for another method', async () => {
    const regions = await fetchWorker('/v1/illusts/333/regions', {
      method: 'POST',
    });
    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r1/translations',
      { method: 'POST' },
    );
    const putRegions = await fetchWorker('/v1/illusts/333/regions', {
      method: 'PUT',
    });

    expect(regions.status).toBe(401);
    expect(translations.status).toBe(401);
    expect(putRegions.status).toBe(405);
  });
});
