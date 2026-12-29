import { beforeEach, describe, expect, it } from 'vitest';
import { LISTING_BATCH_MAX } from '../../src/lib/listing';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord, readRecordList } from './helpers';

const workerEnv = getWorkerEnv();

async function fetchWorker(path: string): Promise<Response> {
  return worker.fetch(new Request(`https://example.com${path}`), workerEnv);
}

async function seed(): Promise<void> {
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
    workerEnv.DB.prepare('DELETE FROM follows'),
    workerEnv.DB.prepare('DELETE FROM votes'),
    workerEnv.DB.prepare('DELETE FROM reports'),
    workerEnv.DB.prepare('DELETE FROM candidates'),
    workerEnv.DB.prepare('DELETE FROM regions'),
    workerEnv.DB.prepare('DELETE FROM sessions'),
    workerEnv.DB.prepare('DELETE FROM users'),
    workerEnv.DB.prepare(
      `INSERT INTO users (id, username, email, password_hash, created_at) VALUES
        ('author-a', 'author_a', 'author-a@example.com', 'test-hash', '2026-01-01T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at, deleted_at)
       VALUES
        ('111-r1', '111', 0, 0.1, 0.1, 0.2, 0.1, 'こんにちは', '2026-12-20T00:00:00.000Z', NULL),
        ('333-r1', '333', 0, 0.1, 0.1, 0.2, 0.1, 'おはよう', '2026-12-21T00:00:00.000Z', NULL),
        ('333-r2', '333', 0, 0.2, 0.2, 0.2, 0.1, 'さようなら', '2026-12-21T01:00:00.000Z', NULL),
        ('444-r1', '444', 0, 0.1, 0.1, 0.2, 0.1, 'おやすみ', '2026-12-22T00:00:00.000Z', NULL),
        ('666-r1', '666', 0, 0.1, 0.1, 0.2, 0.1, '削除', '2026-12-19T00:00:00.000Z', '2026-12-24T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at, deleted_at)
       VALUES
        ('111-c-en', '111-r1', 'en', 'Hello', 'author-a', '2026-12-20T12:00:00.000Z', NULL),
        ('111-c-es', '111-r1', 'es', 'Hola', 'author-a', '2026-12-20T13:00:00.000Z', NULL),
        ('333-c-en', '333-r1', 'en', 'Good morning', 'author-a', '2026-12-21T12:00:00.000Z', NULL),
        ('333-c-pt', '333-r1', 'pt', 'Bom dia', 'author-a', '2026-12-21T13:00:00.000Z', NULL),
        ('333-c-del', '333-r2', 'es', 'Gone', 'author-a', '2026-12-24T12:00:00.000Z', '2026-12-25T00:00:00.000Z'),
        ('666-c-en', '666-r1', 'en', 'Deleted region', 'author-a', '2026-12-19T12:00:00.000Z', NULL)`,
    ),
  ]);
}

describe('listing translated illusts', () => {
  beforeEach(async () => {
    await seed();
  });

  it('returns languages for mixed ids and omits untranslated artworks', async () => {
    const response = await fetchWorker(
      '/v1/illusts/translated?ids=111,333,444,999',
    );
    const body = readRecord(await readJson(response));
    const illusts = readRecordList(body.illusts);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=60');
    expect(illusts).toEqual([
      { illustId: '111', languages: ['en', 'es'] },
      { illustId: '333', languages: ['en', 'pt'] },
    ]);
  });

  it('excludes deleted candidates and deleted regions', async () => {
    const response = await fetchWorker('/v1/illusts/translated?ids=333,666');
    const illusts = readRecordList(
      readRecord(await readJson(response)).illusts,
    );

    expect(response.status).toBe(200);
    expect(illusts).toEqual([{ illustId: '333', languages: ['en', 'pt'] }]);
  });

  it('dedupes ids and keeps request order', async () => {
    const response = await fetchWorker(
      '/v1/illusts/translated?ids=333,111,333',
    );
    const illusts = readRecordList(
      readRecord(await readJson(response)).illusts,
    );

    expect(illusts.map((entry) => entry.illustId)).toEqual(['333', '111']);
  });

  it('rejects an empty list, a non-numeric id, and more than the batch cap', async () => {
    const empty = await fetchWorker('/v1/illusts/translated');
    expect(empty.status).toBe(400);
    expect(readRecord(await readJson(empty))).toEqual({ error: 'invalid' });

    const invalid = await fetchWorker('/v1/illusts/translated?ids=111,abc');
    expect(invalid.status).toBe(400);

    const tooMany = Array.from({ length: LISTING_BATCH_MAX + 1 }, (_, index) =>
      String(index + 1),
    ).join(',');
    const overflow = await fetchWorker(`/v1/illusts/translated?ids=${tooMany}`);
    expect(overflow.status).toBe(400);
  });
});
