import { beforeEach, describe, expect, it } from 'vitest';
import { BROWSE_PAGE_SIZE } from '../../src/lib/types';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord, readRecordList } from './helpers';

const workerEnv = getWorkerEnv();
const FOLLOWER_TOKEN = 'browse-follower-token';
const MOD_TOKEN = 'browse-mod-token';

async function fetchWorker(path: string, token?: string): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return worker.fetch(
    new Request(`https://example.com${path}`, { headers }),
    workerEnv,
  );
}

async function seed(): Promise<void> {
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
    workerEnv.DB.prepare('DELETE FROM follows'),
    workerEnv.DB.prepare('DELETE FROM request_writes'),
    workerEnv.DB.prepare('DELETE FROM translation_requests'),
    workerEnv.DB.prepare('DELETE FROM votes'),
    workerEnv.DB.prepare('DELETE FROM reports'),
    workerEnv.DB.prepare('DELETE FROM candidates'),
    workerEnv.DB.prepare('DELETE FROM regions'),
    workerEnv.DB.prepare('DELETE FROM posts'),
    workerEnv.DB.prepare('DELETE FROM sessions'),
    workerEnv.DB.prepare('DELETE FROM users'),
    workerEnv.DB.prepare(
      `INSERT INTO users (id, username, email, password_hash, created_at) VALUES
        ('author-a', 'author_a', 'author-a@example.com', 'test-hash', '2026-01-01T00:00:00.000Z'),
        ('user-req', 'user_req', 'req@example.com', 'test-hash', '2026-01-01T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO posts (illust_id, title, artist_name, artist_id, r18, updated_at) VALUES
        ('111', 'Morning 100%', 'Artist A', '11', 0, '2026-12-20T00:00:00.000Z'),
        ('333', 'Three pages', 'Artist B', '12', 0, '2026-12-20T00:00:00.000Z'),
        ('444', 'Night work', 'Artist C', '13', 1, '2026-12-20T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at, deleted_at)
       VALUES
        ('111-r1', '111', 0, 0.1, 0.1, 0.2, 0.1, 'こんにちは', '2026-12-20T00:00:00.000Z', NULL),
        ('333-r1', '333', 0, 0.1, 0.1, 0.2, 0.1, 'おはよう', '2026-12-21T00:00:00.000Z', NULL),
        ('333-r2', '333', 0, 0.2, 0.2, 0.2, 0.1, 'さようなら', '2026-12-21T01:00:00.000Z', NULL),
        ('444-r1', '444', 0, 0.1, 0.1, 0.2, 0.1, 'おやすみ', '2026-12-22T00:00:00.000Z', NULL),
        ('555-r1', '555', 0, 0.1, 0.1, 0.2, 0.1, '未保存', '2026-12-23T00:00:00.000Z', NULL),
        ('666-r1', '666', 0, 0.1, 0.1, 0.2, 0.1, '削除', '2026-12-19T00:00:00.000Z', '2026-12-24T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at, deleted_at)
       VALUES
        ('111-c-en', '111-r1', 'en', 'Hello', 'author-a', '2026-12-20T12:00:00.000Z', NULL),
        ('333-c-en', '333-r1', 'en', 'Good morning', 'author-a', '2026-12-21T12:00:00.000Z', NULL),
        ('333-c-pt', '333-r1', 'pt', 'Bom dia', 'author-a', '2026-12-21T13:00:00.000Z', NULL),
        ('444-c-en', '444-r1', 'en', 'Good night', 'author-a', '2026-12-22T12:00:00.000Z', NULL),
        ('555-c-en', '555-r1', 'en', 'Unsaved', 'author-a', '2026-12-23T12:00:00.000Z', NULL),
        ('333-c-del', '333-r2', 'en', 'Gone', 'author-a', '2026-12-24T12:00:00.000Z', '2026-12-25T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO translation_requests
        (illust_id, user_id, language, created_at, updated_at)
       VALUES
        ('111', 'user-req', 'en', '2026-12-20T00:00:00.000Z', '2026-12-20T00:00:00.000Z'),
        ('333', 'user-req', 'es', '2026-12-20T00:00:00.000Z', '2026-12-20T00:00:00.000Z'),
        ('444', 'author-a', 'en', '2026-12-20T00:00:00.000Z', '2026-12-20T00:00:00.000Z'),
        ('444', 'user-req', 'en', '2026-12-20T00:00:00.000Z', '2026-12-20T00:00:00.000Z')`,
    ),
  ]);
}

describe('browse API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('lists translated posts newest first and includes saved metadata', async () => {
    const response = await fetchWorker('/v1/browse/translated');
    const body = readRecord(await readJson(response));
    const entries = readRecordList(body.entries);

    expect(response.status).toBe(200);
    expect(entries.map((entry) => entry.illustId)).toEqual([
      '555',
      '444',
      '333',
      '111',
    ]);
    expect(entries[0]).toMatchObject({
      illustId: '555',
      post: null,
      languages: ['en'],
    });
    expect(entries[2]).toMatchObject({
      illustId: '333',
      post: {
        title: 'Three pages',
        artistName: 'Artist B',
        artistId: '12',
        r18: false,
      },
      languages: ['en', 'pt'],
    });
    expect(entries[1]).toMatchObject({
      post: { r18: true },
    });
  });

  it('filters translated posts by language and search text', async () => {
    const language = await fetchWorker('/v1/browse/translated?language=pt');
    const languageEntries = readRecordList(
      readRecord(await readJson(language)).entries,
    );
    expect(languageEntries.map((entry) => entry.illustId)).toEqual(['333']);

    const search = await fetchWorker('/v1/browse/translated?q=Artist%20A');
    const searchEntries = readRecordList(
      readRecord(await readJson(search)).entries,
    );
    expect(searchEntries.map((entry) => entry.illustId)).toEqual(['111']);
  });

  it('escapes LIKE wildcards in the translated search', async () => {
    const response = await fetchWorker('/v1/browse/translated?q=100%25');
    const entries = readRecordList(
      readRecord(await readJson(response)).entries,
    );
    expect(entries.map((entry) => entry.illustId)).toEqual(['111']);

    const wildcard = await fetchWorker('/v1/browse/translated?q=%25');
    const wildcardEntries = readRecordList(
      readRecord(await readJson(wildcard)).entries,
    );
    expect(wildcardEntries.map((entry) => entry.illustId)).toEqual(['111']);
  });

  it('pages translated posts with a cursor', async () => {
    const inserts: D1PreparedStatement[] = [];
    for (let index = 0; index < BROWSE_PAGE_SIZE; index += 1) {
      const illustId = String(1000 + index);
      inserts.push(
        workerEnv.DB.prepare(
          `INSERT INTO regions
            (id, illust_id, page_index, x, y, width, height, original, created_at)
           VALUES (?, ?, 0, 0.1, 0.1, 0.2, 0.1, 'ページ', ?)`,
        ).bind(
          `${illustId}-r1`,
          illustId,
          `2026-12-10T00:00:${String(index).padStart(2, '0')}.000Z`,
        ),
        workerEnv.DB.prepare(
          `INSERT INTO candidates
            (id, region_id, language, text, author_id, created_at)
           VALUES (?, ?, 'en', 'Page', 'author-a', ?)`,
        ).bind(
          `${illustId}-c-en`,
          `${illustId}-r1`,
          `2026-12-10T00:00:${String(index).padStart(2, '0')}.000Z`,
        ),
      );
    }
    await workerEnv.DB.batch(inserts);

    const first = readRecord(
      await readJson(await fetchWorker('/v1/browse/translated')),
    );
    const firstEntries = readRecordList(first.entries);
    expect(firstEntries).toHaveLength(BROWSE_PAGE_SIZE);
    expect(typeof first.nextCursor).toBe('string');

    const second = readRecord(
      await readJson(
        await fetchWorker(
          `/v1/browse/translated?cursor=${encodeURIComponent(String(first.nextCursor))}`,
        ),
      ),
    );
    const secondEntries = readRecordList(second.entries);
    expect(secondEntries.length).toBeGreaterThan(0);
    expect(
      firstEntries.some((entry) =>
        secondEntries.some((other) => other.illustId === entry.illustId),
      ),
    ).toBe(false);
  });

  it('lists requested posts by count and marks existing translations', async () => {
    const response = await fetchWorker('/v1/browse/requested?language=en');
    const entries = readRecordList(
      readRecord(await readJson(response)).entries,
    );

    expect(response.status).toBe(200);
    expect(entries.map((entry) => entry.illustId)).toEqual(['444', '111']);
    expect(entries[0]).toMatchObject({
      illustId: '444',
      count: 2,
      hasTranslations: true,
    });
    expect(entries[1]).toMatchObject({
      illustId: '111',
      count: 1,
      hasTranslations: true,
    });

    const spanish = await fetchWorker('/v1/browse/requested?language=es');
    const spanishEntries = readRecordList(
      readRecord(await readJson(spanish)).entries,
    );
    expect(spanishEntries).toEqual([
      expect.objectContaining({
        illustId: '333',
        count: 1,
        hasTranslations: false,
      }),
    ]);
  });

  it('requires a language on the requested list', async () => {
    const response = await fetchWorker('/v1/browse/requested');
    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_language' });
  });

  it('lists recent translations newest first and skips deleted rows', async () => {
    const response = await fetchWorker('/v1/browse/recent');
    const entries = readRecordList(
      readRecord(await readJson(response)).entries,
    );
    expect(entries.map((entry) => entry.candidateId)).toEqual([
      '555-c-en',
      '444-c-en',
      '333-c-pt',
      '333-c-en',
      '111-c-en',
    ]);
    expect(entries[0]).toMatchObject({
      text: 'Unsaved',
      original: '未保存',
      authorName: 'author_a',
      post: null,
    });
  });

  it('lists untranslated regions oldest first', async () => {
    const anyLanguage = await fetchWorker('/v1/browse/untranslated');
    const anyEntries = readRecordList(
      readRecord(await readJson(anyLanguage)).entries,
    );
    expect(anyEntries.map((entry) => entry.regionId)).toEqual(['333-r2']);

    const english = await fetchWorker('/v1/browse/untranslated?language=en');
    const englishEntries = readRecordList(
      readRecord(await readJson(english)).entries,
    );
    expect(englishEntries.map((entry) => entry.regionId)).toEqual(['333-r2']);

    const portuguese = await fetchWorker('/v1/browse/untranslated?language=pt');
    const portugueseEntries = readRecordList(
      readRecord(await readJson(portuguese)).entries,
    );
    expect(portugueseEntries.map((entry) => entry.regionId)).toEqual([
      '111-r1',
      '333-r2',
      '444-r1',
      '555-r1',
    ]);
  });

  it('rejects an invalid language or cursor', async () => {
    const language = await fetchWorker('/v1/browse/translated?language=xx');
    expect(language.status).toBe(400);
    expect(await readJson(language)).toEqual({ error: 'invalid_language' });

    const cursor = await fetchWorker('/v1/browse/recent?cursor=bad');
    expect(cursor.status).toBe(400);
    expect(await readJson(cursor)).toEqual({ error: 'invalid' });
  });

  it('filters translated and recent lists to followed public authors', async () => {
    const followerHash = await sha256Hex(FOLLOWER_TOKEN);
    const modHash = await sha256Hex(MOD_TOKEN);
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `INSERT INTO users (id, username, email, password_hash, created_at, role, profile_visibility, hide_activity) VALUES
          ('user-follow', 'user_follow', 'follow@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user', 'public', 0),
          ('user-mod', 'user_mod', 'mod@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'moderator', 'public', 0),
          ('author-public', 'author_public', 'public@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user', 'public', 0),
          ('author-private', 'author_private', 'private@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user', 'private', 0),
          ('author-hidden', 'author_hidden', 'hidden@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user', 'public', 1),
          ('author-other', 'author_other', 'other@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user', 'public', 0)`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
         VALUES
          (?, 'user-follow', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
          (?, 'user-mod', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
      ).bind(followerHash, modHash),
      workerEnv.DB.prepare(
        `UPDATE users SET profile_visibility = 'public' WHERE id = 'author-a'`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO regions
          (id, illust_id, page_index, x, y, width, height, original, created_at, deleted_at)
         VALUES
          ('777-r1', '777', 0, 0.1, 0.1, 0.2, 0.1, '公開', '2026-12-26T00:00:00.000Z', NULL),
          ('778-r1', '778', 0, 0.1, 0.1, 0.2, 0.1, '非公開', '2026-12-26T00:00:00.000Z', NULL),
          ('779-r1', '779', 0, 0.1, 0.1, 0.2, 0.1, '非表示', '2026-12-26T00:00:00.000Z', NULL),
          ('780-r1', '780', 0, 0.1, 0.1, 0.2, 0.1, '他人', '2026-12-26T00:00:00.000Z', NULL)`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO candidates
          (id, region_id, language, text, author_id, created_at, deleted_at)
         VALUES
          ('777-c-en', '777-r1', 'en', 'Public', 'author-public', '2026-12-26T12:00:00.000Z', NULL),
          ('778-c-en', '778-r1', 'en', 'Private', 'author-private', '2026-12-26T13:00:00.000Z', NULL),
          ('779-c-en', '779-r1', 'en', 'Hidden', 'author-hidden', '2026-12-26T14:00:00.000Z', NULL),
          ('780-c-en', '780-r1', 'en', 'Other', 'author-other', '2026-12-26T15:00:00.000Z', NULL)`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO follows (follower_id, followee_id, created_at) VALUES
          ('user-follow', 'author-public', '2026-12-26T00:00:00.000Z'),
          ('user-follow', 'author-private', '2026-12-26T00:00:00.000Z'),
          ('user-follow', 'author-hidden', '2026-12-26T00:00:00.000Z'),
          ('user-mod', 'author-public', '2026-12-26T00:00:00.000Z'),
          ('user-mod', 'author-private', '2026-12-26T00:00:00.000Z'),
          ('user-mod', 'author-hidden', '2026-12-26T00:00:00.000Z')`,
      ),
    ]);

    const signedOut = await fetchWorker('/v1/browse/translated?following=1');
    expect(signedOut.status).toBe(401);
    expect(await readJson(signedOut)).toEqual({ error: 'unauthorized' });
    const signedOutRecent = await fetchWorker('/v1/browse/recent?following=1');
    expect(signedOutRecent.status).toBe(401);

    const translated = await fetchWorker(
      '/v1/browse/translated?following=1',
      FOLLOWER_TOKEN,
    );
    const translatedEntries = readRecordList(
      readRecord(await readJson(translated)).entries,
    );
    expect(translated.status).toBe(200);
    expect(translatedEntries.map((entry) => entry.illustId)).toEqual(['777']);

    const recent = await fetchWorker(
      '/v1/browse/recent?following=1',
      FOLLOWER_TOKEN,
    );
    const recentEntries = readRecordList(
      readRecord(await readJson(recent)).entries,
    );
    expect(recent.status).toBe(200);
    expect(recentEntries.map((entry) => entry.candidateId)).toEqual([
      '777-c-en',
    ]);

    const moderator = await fetchWorker(
      '/v1/browse/translated?following=1',
      MOD_TOKEN,
    );
    const moderatorEntries = readRecordList(
      readRecord(await readJson(moderator)).entries,
    );
    expect(moderatorEntries.map((entry) => entry.illustId)).toEqual([
      '779',
      '778',
      '777',
    ]);
  });
});
