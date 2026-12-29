import { beforeEach, describe, expect, it } from 'vitest';
import { MODERATION_LOG_PAGE_SIZE } from '../../src/lib/types';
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
const AUTHOR_TOKEN = 'log-author-token';
const OTHER_TOKEN = 'log-other-token';
const MOD_TOKEN = 'log-mod-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function getPath(path: string, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(path, { headers });
}

async function postJson(
  path: string,
  body: unknown,
  token: string | null,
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
        ('user-other', 'user_other', 'other@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user'),
        ('user-mod', 'user_mod', 'mod@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'moderator')`,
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
        ('333-r-own', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z', 'user-author')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-other', '333-r-own', 'en', 'Morning', 'user-other', '2026-12-20T00:00:00.000Z')`,
    ),
  ]);
}

describe('moderation log API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('blocks a non-moderator from the log', async () => {
    const listed = await getPath('/v1/moderation/actions', AUTHOR_TOKEN);
    expect(listed.status).toBe(403);
    expect(await readJson(listed)).toEqual({ error: 'forbidden' });
  });

  it('lists actions newest first with artwork and report links', async () => {
    const created = await postJson(
      '/v1/reports',
      { kind: 'translation', candidateId: '333-c-other', reason: 'spam' },
      AUTHOR_TOKEN,
    );
    const reportId = readString(readRecord(await readJson(created)).id);
    expect(
      (
        await postJson(
          `/v1/reports/${reportId}/resolution`,
          { action: 'dismiss' },
          MOD_TOKEN,
        )
      ).status,
    ).toBe(204);
    expect(
      (
        await fetchWorker('/v1/candidates/333-c-other', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${MOD_TOKEN}` },
        })
      ).status,
    ).toBe(204);

    const listed = await getPath('/v1/moderation/actions', MOD_TOKEN);
    expect(listed.status).toBe(200);
    const page = readRecord(await readJson(listed));
    const entries = readRecordList(page.entries);
    expect(entries[0]).toEqual(
      expect.objectContaining({
        action: 'delete_candidate',
        targetType: 'candidate',
        targetId: '333-c-other',
        illustId: '333',
        actor: { id: 'user-mod', name: 'user_mod' },
      }),
    );
    expect(entries[1]).toEqual(
      expect.objectContaining({
        action: 'dismiss_report',
        targetType: 'report',
        targetId: reportId,
        reportKind: 'translation',
      }),
    );
  });

  it('paginates the moderation log', async () => {
    const inserts = Array.from(
      { length: MODERATION_LOG_PAGE_SIZE + 1 },
      (_, index) => {
        const stamp = `2026-12-20T00:00:${String(index).padStart(2, '0')}.000Z`;
        return workerEnv.DB.prepare(
          `INSERT INTO moderation_actions
            (id, actor_id, action, target_type, target_id, until, created_at)
           VALUES (?, 'user-mod', 'edit_region', 'region', '333-r-own', NULL, ?)`,
        ).bind(`log-${index}`, stamp);
      },
    );
    await workerEnv.DB.batch(inserts);

    const first = await getPath('/v1/moderation/actions', MOD_TOKEN);
    const firstPage = readRecord(await readJson(first));
    expect(readRecordList(firstPage.entries)).toHaveLength(
      MODERATION_LOG_PAGE_SIZE,
    );
    const cursor = readString(firstPage.nextCursor);

    const second = await getPath(
      `/v1/moderation/actions?cursor=${encodeURIComponent(cursor)}`,
      MOD_TOKEN,
    );
    const secondPage = readRecord(await readJson(second));
    expect(readRecordList(secondPage.entries)).toHaveLength(1);
    expect(secondPage.nextCursor).toBeNull();
  });
});
