import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord, readString } from './helpers';

const workerEnv = getWorkerEnv();
const TOKEN = 'achievement-session-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function postJson(path: string, body: unknown): Promise<Response> {
  return fetchWorker(path, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function unlocks(): Promise<
  { achievement: string; level: number; source_id: string | null }[]
> {
  const rows = await workerEnv.DB.prepare(
    `SELECT achievement, level, source_id
     FROM achievement_unlocks
     WHERE user_id = 'user-ach'
     ORDER BY achievement, level`,
  ).all<{
    achievement: string;
    level: number;
    source_id: string | null;
  }>();
  return rows.results;
}

async function seed(): Promise<void> {
  const tokenHash = await sha256Hex(TOKEN);
  await workerEnv.DB.batch([
    workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
    workerEnv.DB.prepare('DELETE FROM follows'),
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
      `INSERT INTO users (id, username, email, password_hash, created_at)
       VALUES ('user-ach', 'user_ach', 'ach@example.com', 'test-hash', '2026-01-01T00:00:00.000Z')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES (?, 'user-ach', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(tokenHash),
  ]);
}

describe('achievement unlocks', () => {
  beforeEach(async () => {
    await seed();
  });

  it('unlocks level 1 on the first region and the first translation', async () => {
    const region = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      original: 'こんにちは',
      flags: [],
    });
    const regionId = readString(readRecord(await readJson(region)).regionId);
    expect(region.status).toBe(201);
    expect(await unlocks()).toEqual([
      { achievement: 'regions', level: 1, source_id: regionId },
    ]);

    const translation = await postJson(
      `/v1/illusts/333/regions/${regionId}/translations`,
      { language: 'en', text: 'Hello', flags: [] },
    );
    const candidateId = readString(
      readRecord(await readJson(translation)).candidateId,
    );
    expect(translation.status).toBe(201);
    expect(await unlocks()).toEqual([
      { achievement: 'regions', level: 1, source_id: regionId },
      { achievement: 'translations', level: 1, source_id: candidateId },
    ]);
  });

  it('adds a second history row when the tenth translation is added', async () => {
    const region = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      original: 'こんにちは',
      flags: [],
    });
    const regionId = readString(readRecord(await readJson(region)).regionId);

    let lastId = '';
    for (let index = 0; index < 10; index += 1) {
      const translation = await postJson(
        `/v1/illusts/333/regions/${regionId}/translations`,
        { language: 'en', text: `Hello ${index}`, flags: [] },
      );
      lastId = readString(readRecord(await readJson(translation)).candidateId);
    }

    const translationUnlocks = (await unlocks()).filter(
      (row) => row.achievement === 'translations',
    );
    expect(translationUnlocks).toEqual([
      expect.objectContaining({ achievement: 'translations', level: 1 }),
      { achievement: 'translations', level: 2, source_id: lastId },
    ]);
  });

  it('does not duplicate unlocks when the same level is reached again', async () => {
    const first = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      original: '一',
      flags: [],
    });
    const firstId = readString(readRecord(await readJson(first)).regionId);
    await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.2, y: 0.2, width: 0.2, height: 0.1 },
      original: '二',
      flags: [],
    });
    expect(await unlocks()).toEqual([
      { achievement: 'regions', level: 1, source_id: firstId },
    ]);
  });

  it('keeps unlocks after the contribution is deleted', async () => {
    const region = await postJson('/v1/illusts/333/regions', {
      pageIndex: 0,
      box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      original: 'こんにちは',
      flags: [],
    });
    const regionId = readString(readRecord(await readJson(region)).regionId);
    const deleted = await fetchWorker(`/v1/regions/${regionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    expect(deleted.status).toBe(204);
    expect(await unlocks()).toEqual([
      { achievement: 'regions', level: 1, source_id: regionId },
    ]);
  });

  it('backfills unlocks from existing contribution history', async () => {
    const statements: D1PreparedStatement[] = [];
    for (let index = 0; index < 10; index += 1) {
      const stamp = `2026-12-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`;
      statements.push(
        workerEnv.DB.prepare(
          `INSERT INTO regions
            (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
           VALUES (?, '333', 0, 0.1, 0.1, 0.2, 0.1, '文', ?, 'user-ach')`,
        ).bind(`hist-r-${index}`, stamp),
      );
    }
    await workerEnv.DB.batch(statements);
    expect(await unlocks()).toEqual([]);

    await workerEnv.DB.prepare(
      `INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
       SELECT author_id, 'regions', 1, created_at, id
       FROM (
         SELECT id, author_id, created_at,
           ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
         FROM regions
         WHERE deleted_at IS NULL
           AND author_id IS NOT NULL
           AND author_id IN (SELECT id FROM users)
       )
       WHERE n = 1`,
    ).run();
    await workerEnv.DB.prepare(
      `INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
       SELECT author_id, 'regions', 2, created_at, id
       FROM (
         SELECT id, author_id, created_at,
           ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY created_at ASC, id ASC) AS n
         FROM regions
         WHERE deleted_at IS NULL
           AND author_id IS NOT NULL
           AND author_id IN (SELECT id FROM users)
       )
       WHERE n = 10`,
    ).run();

    const rows = await workerEnv.DB.prepare(
      `SELECT achievement, level, unlocked_at, source_id
       FROM achievement_unlocks
       WHERE user_id = 'user-ach'
       ORDER BY level`,
    ).all<{
      achievement: string;
      level: number;
      unlocked_at: string;
      source_id: string | null;
    }>();
    expect(rows.results).toEqual([
      {
        achievement: 'regions',
        level: 1,
        unlocked_at: '2026-12-01T00:00:00.000Z',
        source_id: 'hist-r-0',
      },
      {
        achievement: 'regions',
        level: 2,
        unlocked_at: '2026-12-10T00:00:00.000Z',
        source_id: 'hist-r-9',
      },
    ]);
  });

  it('skips backfill rows whose author is not a user', async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `INSERT INTO regions
          (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
         VALUES ('seed-r', '333', 0, 0.1, 0.1, 0.2, 0.1, '文', '2026-12-20T00:00:00.000Z', NULL)`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO candidates
          (id, region_id, language, text, author_id, created_at)
         VALUES ('seed-c', 'seed-r', 'en', 'Hello', 'author-a', '2026-12-20T00:00:00.000Z')`,
      ),
    ]);

    await workerEnv.DB.prepare(
      `INSERT INTO achievement_unlocks (user_id, achievement, level, unlocked_at, source_id)
       SELECT author_id, 'translations', 1, created_at, id
       FROM (
         SELECT c.id AS id, c.author_id AS author_id, c.created_at AS created_at,
           ROW_NUMBER() OVER (PARTITION BY c.author_id ORDER BY c.created_at ASC, c.id ASC) AS n
         FROM candidates c
         JOIN regions r ON r.id = c.region_id
         WHERE c.deleted_at IS NULL
           AND r.deleted_at IS NULL
           AND c.author_id IN (SELECT id FROM users)
       )
       WHERE n = 1`,
    ).run();

    const rows = await workerEnv.DB.prepare(
      `SELECT user_id FROM achievement_unlocks`,
    ).all<{ user_id: string }>();
    expect(rows.results).toEqual([]);
  });
});
