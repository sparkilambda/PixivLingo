import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord, readRecordList } from './helpers';

const workerEnv = getWorkerEnv();
const AUTHOR_TOKEN = 'moderation-author-token';
const OTHER_TOKEN = 'moderation-other-token';
const MOD_TOKEN = 'moderation-mod-token';
const VOTER_TOKEN = 'moderation-voter-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function deletePath(
  path: string,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(path, { method: 'DELETE', headers });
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

async function patchJson(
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
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  });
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
        ('333-r-empty', '333', 0, 0.5, 0.08, 0.3, 0.1, '空', '2026-12-20T00:00:00.000Z', 'user-author'),
        ('333-r-seed', '333', 1, 0.2, 0.4, 0.4, 0.12, 'ありがとう', '2026-12-20T00:00:00.000Z', NULL)`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at)
       VALUES
        ('333-c-own', '333-r-own', 'en', 'Good morning', 'user-author', '2026-12-20T00:00:00.000Z'),
        ('333-c-other', '333-r-own', 'en', 'Morning', 'user-other', '2026-12-20T00:00:00.000Z'),
        ('333-c-seed', '333-r-seed', 'en', 'Thank you', 'author-a', '2026-12-20T00:00:00.000Z')`,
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

describe('moderation API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('lets an author delete their own candidate', async () => {
    const deleted = await deletePath('/v1/candidates/333-c-own', AUTHOR_TOKEN);
    expect(deleted.status).toBe(204);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
    );
    const body = readRecordList(await readJson(translations));
    expect(body.map((candidate) => candidate.id)).toEqual(['333-c-other']);

    const vote = await fetchWorker('/v1/candidates/333-c-own/vote', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${VOTER_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ value: 1 }),
    });
    expect(vote.status).toBe(404);

    expect(await actionRows()).toEqual([
      {
        action: 'delete_candidate',
        target_type: 'candidate',
        target_id: '333-c-own',
        actor_id: 'user-author',
      },
    ]);
  });

  it('blocks an author from deleting a region that still has a candidate', async () => {
    const blocked = await deletePath('/v1/regions/333-r-own', AUTHOR_TOKEN);
    expect(blocked.status).toBe(409);
    expect(await readJson(blocked)).toEqual({
      error: 'region_has_translations',
    });

    expect(
      (await deletePath('/v1/candidates/333-c-own', AUTHOR_TOKEN)).status,
    ).toBe(204);
    expect(
      (await deletePath('/v1/candidates/333-c-other', MOD_TOKEN)).status,
    ).toBe(204);

    const deleted = await deletePath('/v1/regions/333-r-own', AUTHOR_TOKEN);
    expect(deleted.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.map((region) => region.id)).toEqual([
      '333-r-empty',
      '333-r-seed',
    ]);
  });

  it('lets an author delete their empty region', async () => {
    const deleted = await deletePath('/v1/regions/333-r-empty', AUTHOR_TOKEN);
    expect(deleted.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.map((region) => region.id)).not.toContain('333-r-empty');
    expect(await actionRows()).toEqual([
      {
        action: 'delete_region',
        target_type: 'region',
        target_id: '333-r-empty',
        actor_id: 'user-author',
      },
    ]);
  });

  it("blocks a non-moderator from deleting someone else's candidate or region", async () => {
    const candidate = await deletePath('/v1/candidates/333-c-own', OTHER_TOKEN);
    const region = await deletePath('/v1/regions/333-r-empty', OTHER_TOKEN);
    const seeded = await deletePath('/v1/regions/333-r-seed', AUTHOR_TOKEN);

    expect(candidate.status).toBe(403);
    expect(await readJson(candidate)).toEqual({ error: 'forbidden' });
    expect(region.status).toBe(403);
    expect(seeded.status).toBe(403);
  });

  it('lets an author edit an empty region and writes one audit row', async () => {
    const edited = await patchJson(
      '/v1/regions/333-r-empty',
      {
        original: '  直した  ',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
      },
      AUTHOR_TOKEN,
    );
    expect(edited.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-empty')).toEqual(
      expect.objectContaining({
        original: '直した',
        box: { x: 0.2, y: 0.2, width: 0.25, height: 0.15 },
      }),
    );
    expect(await actionRows()).toEqual([
      {
        action: 'edit_region',
        target_type: 'region',
        target_id: '333-r-empty',
        actor_id: 'user-author',
      },
    ]);
  });

  it('lets an author edit only the original text', async () => {
    const edited = await patchJson(
      '/v1/regions/333-r-empty',
      { original: 'こんばんは' },
      AUTHOR_TOKEN,
    );
    expect(edited.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-empty')).toEqual(
      expect.objectContaining({
        original: 'こんばんは',
        box: { x: 0.5, y: 0.08, width: 0.3, height: 0.1 },
      }),
    );
  });

  it('lets an author edit only the box', async () => {
    const edited = await patchJson(
      '/v1/regions/333-r-empty',
      { box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 } },
      AUTHOR_TOKEN,
    );
    expect(edited.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-empty')).toEqual(
      expect.objectContaining({
        original: '空',
        box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
      }),
    );
  });

  it('blocks an author from editing a region that has a translation', async () => {
    const edited = await patchJson(
      '/v1/regions/333-r-own',
      { original: 'こんばんは' },
      AUTHOR_TOKEN,
    );
    expect(edited.status).toBe(409);
    expect(await readJson(edited)).toEqual({
      error: 'region_has_translations',
    });
    expect(await actionRows()).toEqual([]);
  });

  it('lets an author edit again after the translations are deleted', async () => {
    expect(
      (await deletePath('/v1/candidates/333-c-own', AUTHOR_TOKEN)).status,
    ).toBe(204);
    expect(
      (await deletePath('/v1/candidates/333-c-other', MOD_TOKEN)).status,
    ).toBe(204);

    const edited = await patchJson(
      '/v1/regions/333-r-own',
      { original: 'こんばんは' },
      AUTHOR_TOKEN,
    );
    expect(edited.status).toBe(204);
  });

  it('lets a moderator edit a region that has translations', async () => {
    const edited = await patchJson(
      '/v1/regions/333-r-own',
      { original: '  こんばんは  ' },
      MOD_TOKEN,
    );
    expect(edited.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const body = readRecordList(await readJson(regions));
    expect(body.find((region) => region.id === '333-r-own')).toEqual(
      expect.objectContaining({ original: 'こんばんは' }),
    );
    expect(await actionRows()).toEqual([
      {
        action: 'edit_region',
        target_type: 'region',
        target_id: '333-r-own',
        actor_id: 'user-mod',
      },
    ]);
  });

  it("blocks a user from editing someone else's region", async () => {
    const edited = await patchJson(
      '/v1/regions/333-r-empty',
      { original: 'こんばんは' },
      OTHER_TOKEN,
    );
    expect(edited.status).toBe(403);
    expect(await readJson(edited)).toEqual({ error: 'forbidden' });
  });

  it('returns 404 when a moderator edits a deleted region', async () => {
    const deleted = await deletePath('/v1/regions/333-r-own', MOD_TOKEN);
    expect(deleted.status).toBe(204);

    const edited = await patchJson(
      '/v1/regions/333-r-own',
      { original: 'こんばんは' },
      MOD_TOKEN,
    );
    expect(edited.status).toBe(404);
    expect(await readJson(edited)).toEqual({ error: 'not_found' });
  });

  it('returns 404 when editing a missing region', async () => {
    const edited = await patchJson(
      '/v1/regions/missing',
      { original: 'こんばんは' },
      MOD_TOKEN,
    );
    expect(edited.status).toBe(404);
    expect(await readJson(edited)).toEqual({ error: 'not_found' });
  });

  it('rejects an empty body, empty text, over-long text, and a bad box', async () => {
    const emptyBody = await patchJson(
      '/v1/regions/333-r-empty',
      {},
      AUTHOR_TOKEN,
    );
    const emptyText = await patchJson(
      '/v1/regions/333-r-empty',
      { original: '   ' },
      AUTHOR_TOKEN,
    );
    const longText = await patchJson(
      '/v1/regions/333-r-empty',
      { original: 'あ'.repeat(2001) },
      AUTHOR_TOKEN,
    );
    const badBox = await patchJson(
      '/v1/regions/333-r-empty',
      { box: { x: 0.9, y: 0.1, width: 0.2, height: 0.1 } },
      AUTHOR_TOKEN,
    );

    expect(emptyBody.status).toBe(400);
    expect(emptyText.status).toBe(400);
    expect(longText.status).toBe(400);
    expect(badBox.status).toBe(400);
    expect(await readJson(emptyBody)).toEqual({ error: 'invalid' });
  });

  it('no longer serves the old original-text route', async () => {
    const edited = await putJson(
      '/v1/regions/333-r-own/original',
      { original: 'こんばんは' },
      MOD_TOKEN,
    );
    expect(edited.status).toBe(404);
  });

  it('lets a moderator delete any region and hides its candidates', async () => {
    const deleted = await deletePath('/v1/regions/333-r-own', MOD_TOKEN);
    expect(deleted.status).toBe(204);

    const regions = await fetchWorker('/v1/illusts/333/regions');
    const regionBody = readRecordList(await readJson(regions));
    expect(regionBody.map((region) => region.id)).toEqual([
      '333-r-empty',
      '333-r-seed',
    ]);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
    );
    expect(translations.status).toBe(404);
    expect(await readJson(translations)).toEqual({ error: 'not_found' });

    const vote = await fetchWorker('/v1/candidates/333-c-own/vote', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${VOTER_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ value: 1 }),
    });
    expect(vote.status).toBe(404);

    const submit = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${OTHER_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ language: 'en', text: 'Hi', flags: [] }),
      },
    );
    expect(submit.status).toBe(404);

    expect(await actionRows()).toEqual([
      {
        action: 'delete_region',
        target_type: 'region',
        target_id: '333-r-own',
        actor_id: 'user-mod',
      },
    ]);
  });

  it('hides a deleted candidate from ranking reads', async () => {
    expect(
      (await deletePath('/v1/candidates/333-c-seed', MOD_TOKEN)).status,
    ).toBe(204);

    const translations = await fetchWorker(
      '/v1/illusts/333/regions/333-r-seed/translations',
    );
    expect(await readJson(translations)).toEqual([]);
  });

  it('rejects a signed-out delete', async () => {
    const response = await deletePath('/v1/candidates/333-c-own', null);
    expect(response.status).toBe(401);
    expect(await readJson(response)).toEqual({ error: 'unauthorized' });
  });

  it('blocks a non-moderator from restriction routes', async () => {
    const put = await putJson(
      '/v1/users/user-other/restriction',
      { kind: 'timeout_1d' },
      AUTHOR_TOKEN,
    );
    const lifted = await deletePath(
      '/v1/users/user-other/restriction',
      AUTHOR_TOKEN,
    );

    expect(put.status).toBe(403);
    expect(await readJson(put)).toEqual({ error: 'forbidden' });
    expect(lifted.status).toBe(403);
  });

  it('rejects restricting yourself or another moderator', async () => {
    const self = await putJson(
      '/v1/users/user-mod/restriction',
      { kind: 'ban' },
      MOD_TOKEN,
    );
    await workerEnv.DB.prepare(
      `UPDATE users SET role = 'moderator' WHERE id = 'user-other'`,
    ).run();
    const otherMod = await putJson(
      '/v1/users/user-other/restriction',
      { kind: 'timeout_7d' },
      MOD_TOKEN,
    );

    expect(self.status).toBe(403);
    expect(await readJson(self)).toEqual({ error: 'cannot_restrict' });
    expect(otherMod.status).toBe(403);
    expect(await readJson(otherMod)).toEqual({ error: 'cannot_restrict' });
  });

  it('rejects a timed-out submit and accepts it after the timeout ends', async () => {
    const restricted = await putJson(
      '/v1/users/user-author/restriction',
      { kind: 'timeout_1d' },
      MOD_TOKEN,
    );
    expect(restricted.status).toBe(200);
    const body = readRecord(await readJson(restricted));
    expect(body.until).toEqual(expect.any(String));
    expect(body.until).not.toBe('permanent');

    const blocked = await postJson(
      '/v1/illusts/333/regions',
      {
        pageIndex: 0,
        box: { x: 0.2, y: 0.2, width: 0.2, height: 0.1 },
        original: 'テスト',
        flags: [],
      },
      AUTHOR_TOKEN,
    );
    expect(blocked.status).toBe(403);
    expect(await readJson(blocked)).toEqual({
      error: 'restricted',
      until: body.until,
    });

    const vote = await fetchWorker('/v1/candidates/333-c-other/vote', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${AUTHOR_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ value: 1 }),
    });
    expect(vote.status).toBe(200);

    await workerEnv.DB.prepare(
      `UPDATE users SET timeout_until = ? WHERE id = 'user-author'`,
    )
      .bind('2020-01-01T00:00:00.000Z')
      .run();

    const accepted = await postJson(
      '/v1/illusts/333/regions',
      {
        pageIndex: 0,
        box: { x: 0.2, y: 0.2, width: 0.2, height: 0.1 },
        original: 'テスト',
        flags: [],
      },
      AUTHOR_TOKEN,
    );
    expect(accepted.status).toBe(201);

    const actions = await actionRows();
    expect(actions).toEqual([
      expect.objectContaining({
        action: 'timeout',
        target_type: 'user',
        target_id: 'user-author',
        actor_id: 'user-mod',
      }),
    ]);
  });

  it('rejects a banned submit and accepts it after a lift', async () => {
    const banned = await putJson(
      '/v1/users/user-author/restriction',
      { kind: 'ban' },
      MOD_TOKEN,
    );
    expect(banned.status).toBe(200);
    expect(await readJson(banned)).toEqual({ until: 'permanent' });

    const blocked = await postJson(
      '/v1/illusts/333/regions/333-r-empty/translations',
      { language: 'en', text: 'Empty', flags: [] },
      AUTHOR_TOKEN,
    );
    expect(blocked.status).toBe(403);
    expect(await readJson(blocked)).toEqual({
      error: 'restricted',
      until: 'permanent',
    });

    const lifted = await deletePath(
      '/v1/users/user-author/restriction',
      MOD_TOKEN,
    );
    expect(lifted.status).toBe(204);

    const accepted = await postJson(
      '/v1/illusts/333/regions/333-r-empty/translations',
      { language: 'en', text: 'Empty', flags: [] },
      AUTHOR_TOKEN,
    );
    expect(accepted.status).toBe(201);

    expect(await actionRows()).toEqual([
      expect.objectContaining({
        action: 'ban',
        target_type: 'user',
        target_id: 'user-author',
        actor_id: 'user-mod',
      }),
      expect.objectContaining({
        action: 'lift',
        target_type: 'user',
        target_id: 'user-author',
        actor_id: 'user-mod',
      }),
    ]);
  });

  it('writes audit rows for restrict, lift, and author delete', async () => {
    expect(
      (await deletePath('/v1/candidates/333-c-own', AUTHOR_TOKEN)).status,
    ).toBe(204);
    expect(
      (
        await putJson(
          '/v1/users/user-other/restriction',
          { kind: 'timeout_7d' },
          MOD_TOKEN,
        )
      ).status,
    ).toBe(200);
    expect(
      (await deletePath('/v1/users/user-other/restriction', MOD_TOKEN)).status,
    ).toBe(204);

    expect(await actionRows()).toEqual([
      {
        action: 'delete_candidate',
        target_type: 'candidate',
        target_id: '333-c-own',
        actor_id: 'user-author',
      },
      {
        action: 'timeout',
        target_type: 'user',
        target_id: 'user-other',
        actor_id: 'user-mod',
      },
      {
        action: 'lift',
        target_type: 'user',
        target_id: 'user-other',
        actor_id: 'user-mod',
      },
    ]);
  });

  it('does not include author restriction on translation reads', async () => {
    expect(
      (
        await putJson(
          '/v1/users/user-other/restriction',
          { kind: 'ban' },
          MOD_TOKEN,
        )
      ).status,
    ).toBe(200);

    const signedOut = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
    );
    const signedOutBody = readRecordList(await readJson(signedOut));
    expect(
      signedOutBody.find((candidate) => candidate.id === '333-c-other'),
    ).not.toHaveProperty('authorRestriction');

    const authorRead = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
      { headers: { Authorization: `Bearer ${AUTHOR_TOKEN}` } },
    );
    const authorBody = readRecordList(await readJson(authorRead));
    expect(
      authorBody.find((candidate) => candidate.id === '333-c-other'),
    ).not.toHaveProperty('authorRestriction');

    const moderatorRead = await fetchWorker(
      '/v1/illusts/333/regions/333-r-own/translations',
      { headers: { Authorization: `Bearer ${MOD_TOKEN}` } },
    );
    const moderatorBody = readRecordList(await readJson(moderatorRead));
    expect(
      moderatorBody.find((candidate) => candidate.id === '333-c-other'),
    ).not.toHaveProperty('authorRestriction');
    expect(
      moderatorBody.find((candidate) => candidate.id === '333-c-own'),
    ).not.toHaveProperty('authorRestriction');
  });
});
