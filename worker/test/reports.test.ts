import { beforeEach, describe, expect, it } from 'vitest';
import { REPORT_PAGE_SIZE, REPORT_RATE_LIMIT } from '../../src/lib/types';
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
const AUTHOR_TOKEN = 'reports-author-token';
const OTHER_TOKEN = 'reports-other-token';
const MOD_TOKEN = 'reports-mod-token';
const VOTER_TOKEN = 'reports-voter-token';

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

async function getPath(path: string, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(path, { headers });
}

async function putJson(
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
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });
}

async function seed(): Promise<void> {
  const authorHash = await sha256Hex(AUTHOR_TOKEN);
  const otherHash = await sha256Hex(OTHER_TOKEN);
  const modHash = await sha256Hex(MOD_TOKEN);
  const voterHash = await sha256Hex(VOTER_TOKEN);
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
        ('user-mod', 'user_mod', 'mod@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'moderator'),
        ('user-voter', 'user_voter', 'voter@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES
        (?, 'user-author', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-other', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-mod', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z'),
        (?, 'user-voter', '2026-12-20T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
    ).bind(authorHash, otherHash, modHash, voterHash),
    workerEnv.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
       VALUES
        ('333-r-own', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z', 'user-author'),
        ('333-r-empty', '333', 0, 0.5, 0.08, 0.3, 0.1, '空', '2026-12-20T00:00:00.000Z', 'user-author')`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-own', '333-r-own', 'en', 'Good morning', 'user-author', '2026-12-20T00:00:00.000Z'),
        ('333-c-other', '333-r-own', 'en', 'Morning', 'user-other', '2026-12-20T00:00:00.000Z')`,
    ),
  ]);
}

async function actionRows(): Promise<
  Array<{
    action: string;
    target_type: string;
    target_id: string;
    actor_id: string;
  }>
> {
  const result = await workerEnv.DB.prepare(
    `SELECT action, target_type, target_id, actor_id
     FROM moderation_actions
     ORDER BY created_at ASC, id ASC`,
  ).all<{
    action: string;
    target_type: string;
    target_id: string;
    actor_id: string;
  }>();
  return result.results;
}

async function createTranslationReport(
  token: string,
  candidateId = '333-c-other',
  reason = 'wrong',
  note?: string,
): Promise<Response> {
  return postJson(
    '/v1/reports',
    {
      kind: 'translation',
      candidateId,
      reason,
      ...(note !== undefined ? { note } : {}),
    },
    token,
  );
}

describe('reports API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('lets a signed-in user flag a translation', async () => {
    const created = await createTranslationReport(
      AUTHOR_TOKEN,
      '333-c-other',
      'wrong',
      '  not quite  ',
    );
    expect(created.status).toBe(201);
    const body = readRecord(await readJson(created));
    expect(readString(body.id).length).toBeGreaterThan(0);

    const listed = await getPath('/v1/reports', MOD_TOKEN);
    expect(listed.status).toBe(200);
    const page = readRecord(await readJson(listed));
    const reports = readRecordList(page.reports);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toEqual(
      expect.objectContaining({
        kind: 'translation',
        reason: 'wrong',
        note: 'not quite',
        reporter: { id: 'user-author', name: 'user_author' },
      }),
    );
    expect(readRecord(reports[0]?.candidate)).toEqual(
      expect.objectContaining({
        id: '333-c-other',
        text: 'Morning',
        language: 'en',
      }),
    );
    expect(readRecord(reports[0]?.region)).toEqual(
      expect.objectContaining({
        illustId: '333',
        pageIndex: 0,
      }),
    );
  });

  it('lets a signed-in user suggest a region edit', async () => {
    const created = await postJson(
      '/v1/reports',
      {
        kind: 'region_edit',
        regionId: '333-r-own',
        original: 'こんばんは',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
        note: 'box is off',
      },
      OTHER_TOKEN,
    );
    expect(created.status).toBe(201);

    const listed = await getPath('/v1/reports', MOD_TOKEN);
    const page = readRecord(await readJson(listed));
    const reports = readRecordList(page.reports);
    expect(reports[0]).toEqual(
      expect.objectContaining({
        kind: 'region_edit',
        suggestedText: 'こんばんは',
        suggestedBox: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
        note: 'box is off',
      }),
    );
  });

  it('rejects a second open report on the same target', async () => {
    expect((await createTranslationReport(AUTHOR_TOKEN)).status).toBe(201);
    const duplicate = await createTranslationReport(AUTHOR_TOKEN);
    expect(duplicate.status).toBe(409);
    expect(await readJson(duplicate)).toEqual({ error: 'already_reported' });
  });

  it('rejects a report from a restricted user', async () => {
    expect(
      (
        await putJson(
          '/v1/users/user-author/restriction',
          { kind: 'timeout_1d' },
          MOD_TOKEN,
        )
      ).status,
    ).toBe(200);

    const blocked = await createTranslationReport(AUTHOR_TOKEN);
    expect(blocked.status).toBe(403);
    expect(readRecord(await readJson(blocked)).error).toBe('restricted');
  });

  it('rejects the 41st report in a rolling hour', async () => {
    const stamped = new Date().toISOString();
    const inserts = Array.from({ length: REPORT_RATE_LIMIT }, (_, index) =>
      workerEnv.DB.prepare(
        `INSERT INTO reports (
           id, kind, reporter_id, region_id, candidate_id, reason, note,
           suggested_text, suggested_x, suggested_y, suggested_w, suggested_h,
           status, created_at, resolved_at, resolved_by
         ) VALUES (?, 'translation', 'user-author', '333-r-own', '333-c-other',
           'spam', NULL, NULL, NULL, NULL, NULL, NULL, 'dismissed', ?, ?, 'user-mod')`,
      ).bind(`rate-${index}`, stamped, stamped),
    );
    await workerEnv.DB.batch(inserts);

    const blocked = await createTranslationReport(AUTHOR_TOKEN);
    expect(blocked.status).toBe(429);
    expect(await readJson(blocked)).toEqual({ error: 'rate_limited' });
  });

  it('blocks a non-moderator from the queue', async () => {
    const listed = await getPath('/v1/reports', AUTHOR_TOKEN);
    expect(listed.status).toBe(403);
    expect(await readJson(listed)).toEqual({ error: 'forbidden' });
  });

  it('rejects an empty region-edit suggestion', async () => {
    const empty = await postJson(
      '/v1/reports',
      { kind: 'region_edit', regionId: '333-r-own' },
      OTHER_TOKEN,
    );
    const unchanged = await postJson(
      '/v1/reports',
      {
        kind: 'region_edit',
        regionId: '333-r-own',
        original: 'おはよう',
        box: { x: 0.1, y: 0.08, width: 0.35, height: 0.12 },
      },
      OTHER_TOKEN,
    );
    expect(empty.status).toBe(400);
    expect(unchanged.status).toBe(400);
    expect(await readJson(empty)).toEqual({ error: 'invalid' });
  });

  it('lets a moderator dismiss a report', async () => {
    const created = await createTranslationReport(AUTHOR_TOKEN);
    const id = readString(readRecord(await readJson(created)).id);

    const dismissed = await postJson(
      `/v1/reports/${id}/resolution`,
      { action: 'dismiss' },
      MOD_TOKEN,
    );
    expect(dismissed.status).toBe(204);

    const listed = await getPath('/v1/reports', MOD_TOKEN);
    expect(readRecordList(readRecord(await readJson(listed)).reports)).toEqual(
      [],
    );
    expect(await actionRows()).toEqual([
      {
        action: 'dismiss_report',
        target_type: 'report',
        target_id: id,
        actor_id: 'user-mod',
      },
    ]);
  });

  it('lets a moderator resolve a report', async () => {
    const created = await createTranslationReport(AUTHOR_TOKEN);
    const id = readString(readRecord(await readJson(created)).id);

    const resolved = await postJson(
      `/v1/reports/${id}/resolution`,
      { action: 'resolve' },
      MOD_TOKEN,
    );
    expect(resolved.status).toBe(204);
    expect(await actionRows()).toEqual([
      {
        action: 'resolve_report',
        target_type: 'report',
        target_id: id,
        actor_id: 'user-mod',
      },
    ]);
  });

  it('deletes a reported translation and resolves every open report on it', async () => {
    const first = await createTranslationReport(AUTHOR_TOKEN);
    const second = await createTranslationReport(VOTER_TOKEN);
    const firstId = readString(readRecord(await readJson(first)).id);
    const secondId = readString(readRecord(await readJson(second)).id);

    const deleted = await postJson(
      `/v1/reports/${firstId}/resolution`,
      { action: 'delete_target' },
      MOD_TOKEN,
    );
    expect(deleted.status).toBe(204);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
    );
    expect(
      readRecordList(await readJson(translations)).map(
        (candidate) => candidate.id,
      ),
    ).toEqual(['333-c-own']);

    const listed = await getPath('/v1/reports', MOD_TOKEN);
    expect(readRecordList(readRecord(await readJson(listed)).reports)).toEqual(
      [],
    );

    const actions = await actionRows();
    expect(actions).toEqual(
      expect.arrayContaining([
        {
          action: 'delete_candidate',
          target_type: 'candidate',
          target_id: '333-c-other',
          actor_id: 'user-mod',
        },
        {
          action: 'resolve_report',
          target_type: 'report',
          target_id: firstId,
          actor_id: 'user-mod',
        },
        {
          action: 'resolve_report',
          target_type: 'report',
          target_id: secondId,
          actor_id: 'user-mod',
        },
      ]),
    );
  });

  it('applies a suggested text edit', async () => {
    const created = await postJson(
      '/v1/reports',
      {
        kind: 'region_edit',
        regionId: '333-r-own',
        original: 'こんばんは',
      },
      OTHER_TOKEN,
    );
    const id = readString(readRecord(await readJson(created)).id);

    const applied = await postJson(
      `/v1/reports/${id}/resolution`,
      { action: 'apply' },
      MOD_TOKEN,
    );
    expect(applied.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-own')).toEqual(
      expect.objectContaining({ original: 'こんばんは' }),
    );
    expect(await actionRows()).toEqual(
      expect.arrayContaining([
        {
          action: 'edit_region',
          target_type: 'region',
          target_id: '333-r-own',
          actor_id: 'user-mod',
        },
        {
          action: 'apply_report',
          target_type: 'report',
          target_id: id,
          actor_id: 'user-mod',
        },
      ]),
    );
  });

  it('applies a suggested box edit', async () => {
    const created = await postJson(
      '/v1/reports',
      {
        kind: 'region_edit',
        regionId: '333-r-own',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
      },
      OTHER_TOKEN,
    );
    const id = readString(readRecord(await readJson(created)).id);
    expect(
      (
        await postJson(
          `/v1/reports/${id}/resolution`,
          { action: 'apply' },
          MOD_TOKEN,
        )
      ).status,
    ).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-own')).toEqual(
      expect.objectContaining({
        original: 'おはよう',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
      }),
    );
  });

  it('applies a suggested text and box edit', async () => {
    const created = await postJson(
      '/v1/reports',
      {
        kind: 'region_edit',
        regionId: '333-r-own',
        original: 'こんばんは',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
      },
      OTHER_TOKEN,
    );
    const id = readString(readRecord(await readJson(created)).id);
    expect(
      (
        await postJson(
          `/v1/reports/${id}/resolution`,
          { action: 'apply' },
          MOD_TOKEN,
        )
      ).status,
    ).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-own')).toEqual(
      expect.objectContaining({
        original: 'こんばんは',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
      }),
    );
  });

  it('paginates the open report queue', async () => {
    const candidates = Array.from(
      { length: REPORT_PAGE_SIZE + 1 },
      (_, index) =>
        workerEnv.DB.prepare(
          `INSERT INTO candidates
            (id, region_id, language, text, author_id, created_at)
           VALUES (?, '333-r-own', 'en', ?, 'user-other', '2026-12-20T00:00:00.000Z')`,
        ).bind(`page-c-${index}`, `Candidate ${index}`),
    );
    const reports = Array.from({ length: REPORT_PAGE_SIZE + 1 }, (_, index) => {
      const stamp = `2026-12-20T00:00:${String(index).padStart(2, '0')}.000Z`;
      return workerEnv.DB.prepare(
        `INSERT INTO reports (
           id, kind, reporter_id, region_id, candidate_id, reason, status, created_at
         ) VALUES (?, 'translation', 'user-author', '333-r-own', ?,
           'spam', 'open', ?)`,
      ).bind(`page-${index}`, `page-c-${index}`, stamp);
    });
    await workerEnv.DB.batch([...candidates, ...reports]);

    const first = await getPath('/v1/reports', MOD_TOKEN);
    const firstPage = readRecord(await readJson(first));
    expect(readRecordList(firstPage.reports)).toHaveLength(REPORT_PAGE_SIZE);
    const cursor = readString(firstPage.nextCursor);

    const second = await getPath(
      `/v1/reports?cursor=${encodeURIComponent(cursor)}`,
      MOD_TOKEN,
    );
    const secondPage = readRecord(await readJson(second));
    expect(readRecordList(secondPage.reports)).toHaveLength(1);
    expect(secondPage.nextCursor).toBeNull();
  });

  it('rejects a signed-out report', async () => {
    const created = await createTranslationReport('', '333-c-other');
    const signedOut = await postJson(
      '/v1/reports',
      { kind: 'translation', candidateId: '333-c-other', reason: 'wrong' },
      null,
    );
    expect(created.status).toBe(401);
    expect(signedOut.status).toBe(401);
  });

  it('returns 404 for a missing translation', async () => {
    const missing = await createTranslationReport(AUTHOR_TOKEN, 'missing');
    expect(missing.status).toBe(404);
  });

  it('rejects machine as a report reason', async () => {
    const created = await postJson(
      '/v1/reports',
      { kind: 'translation', candidateId: '333-c-other', reason: 'machine' },
      AUTHOR_TOKEN,
    );
    expect(created.status).toBe(400);
    expect(await readJson(created)).toEqual({ error: 'invalid' });
  });

  it('requires a note when the reason is other', async () => {
    const missing = await createTranslationReport(
      AUTHOR_TOKEN,
      '333-c-other',
      'other',
    );
    expect(missing.status).toBe(400);
  });
});
