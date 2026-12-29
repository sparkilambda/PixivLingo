import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import worker from '../src/index';
import {
  PROFILE_ACTIVITY_LIMIT,
  PROFILE_CHANGE_RATE_LIMIT,
} from '../src/profile';
import {
  getWorkerEnv,
  readJson,
  readRecord,
  readRecordList,
  readString,
} from './helpers';

const workerEnv = getWorkerEnv();
const AUTHOR_TOKEN = 'profile-author-token';
const OTHER_TOKEN = 'profile-other-token';
const MOD_TOKEN = 'profile-mod-token';

async function fetchWorker(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return worker.fetch(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function getProfile(
  userId: string,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/users/${userId}/profile`, { headers });
}

async function patchProfile(
  userId: string,
  body: unknown,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchWorker(`/v1/users/${userId}/profile`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  });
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
      `INSERT INTO users (id, username, email, password_hash, created_at, role) VALUES
        ('user-author', 'user_author', 'author@example.com', 'test-hash', '2026-01-01T00:00:00.000Z', 'user'),
        ('user-other', 'user_other', 'other@example.com', 'test-hash', '2026-02-01T00:00:00.000Z', 'user'),
        ('user-mod', 'user_mod', 'mod@example.com', 'test-hash', '2026-03-01T00:00:00.000Z', 'moderator')`,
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
        (id, illust_id, page_index, x, y, width, height, original, created_at, author_id, deleted_at, deleted_by)
       VALUES
        ('333-r-own', '333', 0, 0.1, 0.08, 0.35, 0.12, 'おはよう', '2026-12-20T00:00:00.000Z', 'user-author', NULL, NULL),
        ('333-r-later', '333', 0, 0.5, 0.08, 0.3, 0.1, 'こんにちは', '2026-12-21T00:00:00.000Z', 'user-author', NULL, NULL),
        ('333-r-deleted', '333', 0, 0.2, 0.4, 0.4, 0.12, '削除', '2026-12-19T00:00:00.000Z', 'user-author', '2026-12-22T00:00:00.000Z', 'user-mod'),
        ('333-r-other', '333', 1, 0.2, 0.5, 0.3, 0.1, 'ありがとう', '2026-12-20T00:00:00.000Z', 'user-other', NULL, NULL)`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at, deleted_at, deleted_by)
       VALUES
        ('333-c-own', '333-r-own', 'en', 'Good morning', 'user-author', '2026-12-20T12:00:00.000Z', NULL, NULL),
        ('333-c-later', '333-r-later', 'en', 'Hello', 'user-author', '2026-12-21T12:00:00.000Z', NULL, NULL),
        ('333-c-deleted', '333-r-own', 'en', 'Deleted', 'user-author', '2026-12-20T13:00:00.000Z', '2026-12-22T00:00:00.000Z', 'user-mod'),
        ('333-c-on-deleted-region', '333-r-deleted', 'en', 'Hidden', 'user-author', '2026-12-19T12:00:00.000Z', NULL, NULL),
        ('333-c-other', '333-r-other', 'en', 'Thank you', 'user-other', '2026-12-20T00:00:00.000Z', NULL, NULL)`,
    ),
    workerEnv.DB.prepare(
      `INSERT INTO achievement_unlocks
        (user_id, achievement, level, unlocked_at, source_id)
       VALUES
        ('user-author', 'translations', 1, '2026-12-20T12:00:00.000Z', '333-c-own'),
        ('user-author', 'regions', 1, '2026-12-20T00:00:00.000Z', '333-r-own'),
        ('user-other', 'translations', 1, '2026-12-20T00:00:00.000Z', '333-c-other'),
        ('user-other', 'regions', 1, '2026-12-20T00:00:00.000Z', '333-r-other')`,
    ),
  ]);
}

const AUTHOR_ACHIEVEMENTS = [
  {
    id: 'translations',
    level: 1,
    history: [
      {
        level: 1,
        unlockedAt: '2026-12-20T12:00:00.000Z',
        illustId: '333',
      },
    ],
  },
  {
    id: 'regions',
    level: 1,
    history: [
      {
        level: 1,
        unlockedAt: '2026-12-20T00:00:00.000Z',
        illustId: '333',
      },
    ],
  },
];

const AUTHOR_ACHIEVEMENTS_HIDDEN = AUTHOR_ACHIEVEMENTS.map((achievement) => ({
  ...achievement,
  history: achievement.history.map((entry) => ({
    ...entry,
    illustId: null,
  })),
}));

describe('profile API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('returns the signed-in user their own profile', async () => {
    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));

    expect(response.status).toBe(200);
    expect(body).toEqual({
      id: 'user-author',
      username: 'user_author',
      displayName: null,
      role: 'user',
      joinedAt: '2026-01-01T00:00:00.000Z',
      counts: { regions: 2, translations: 2, followers: 0, following: 0 },
      achievements: AUTHOR_ACHIEVEMENTS,
      tags: [],
      viewerFollows: null,
      restriction: null,
      bio: null,
      links: [],
      visibility: 'private',
      hideActivity: false,
      activityHidden: false,
      activity: [
        {
          kind: 'translation',
          id: '333-c-later',
          illustId: '333',
          regionId: '333-r-later',
          language: 'en',
          text: 'Hello',
          createdAt: '2026-12-21T12:00:00.000Z',
        },
        {
          kind: 'region',
          id: '333-r-later',
          illustId: '333',
          regionId: '333-r-later',
          text: 'こんにちは',
          createdAt: '2026-12-21T00:00:00.000Z',
        },
        {
          kind: 'translation',
          id: '333-c-own',
          illustId: '333',
          regionId: '333-r-own',
          language: 'en',
          text: 'Good morning',
          createdAt: '2026-12-20T12:00:00.000Z',
        },
        {
          kind: 'region',
          id: '333-r-own',
          illustId: '333',
          regionId: '333-r-own',
          text: 'おはよう',
          createdAt: '2026-12-20T00:00:00.000Z',
        },
      ],
    });
    expect(body).not.toHaveProperty('email');
  });

  it('lets a moderator read another user profile', async () => {
    const response = await getProfile('user-author', MOD_TOKEN);
    const body = readRecord(await readJson(response));

    expect(response.status).toBe(200);
    expect(body.username).toBe('user_author');
    expect(body.counts).toEqual({
      regions: 2,
      translations: 2,
      followers: 0,
      following: 0,
    });
    expect(body.achievements).toEqual(AUTHOR_ACHIEVEMENTS);
    expect(body.viewerFollows).toBe(false);
  });

  it('returns a private profile error to another signed-in user', async () => {
    const response = await getProfile('user-author', OTHER_TOKEN);

    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'profile_private' });
  });

  it('returns 404 for an unknown id', async () => {
    const response = await getProfile('missing-user', OTHER_TOKEN);

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('returns a private profile error to a signed-out caller', async () => {
    const response = await getProfile('user-author', null);

    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'profile_private' });
  });

  it('returns 404 when a moderator asks for an unknown user', async () => {
    const response = await getProfile('missing-user', MOD_TOKEN);

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('lets a signed-out visitor read a public profile', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET profile_visibility = 'public' WHERE id = 'user-author'`,
    ).run();

    const response = await getProfile('user-author', null);
    const body = readRecord(await readJson(response));

    expect(response.status).toBe(200);
    expect(body.username).toBe('user_author');
    expect(body.visibility).toBe('public');
    expect(body.activityHidden).toBe(false);
    expect(readRecordList(body.activity).length).toBeGreaterThan(0);
  });

  it('omits activity on a public profile with hide_activity', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users
       SET profile_visibility = 'public', hide_activity = 1
       WHERE id = 'user-author'`,
    ).run();

    const visitor = readRecord(
      await readJson(await getProfile('user-author', OTHER_TOKEN)),
    );
    expect(visitor.activity).toEqual([]);
    expect(visitor.activityHidden).toBe(true);
    expect(visitor.counts).toEqual({
      regions: 2,
      translations: 2,
      followers: 0,
      following: 0,
    });
    expect(visitor.achievements).toEqual(AUTHOR_ACHIEVEMENTS_HIDDEN);

    const owner = readRecord(
      await readJson(await getProfile('user-author', AUTHOR_TOKEN)),
    );
    expect(readRecordList(owner.activity).length).toBeGreaterThan(0);
    expect(owner.activityHidden).toBe(false);
    expect(owner.achievements).toEqual(AUTHOR_ACHIEVEMENTS);
  });

  it('omits deleted rows from counts and activity', async () => {
    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));
    const activity = readRecordList(body.activity);

    expect(body.counts).toEqual({
      regions: 2,
      translations: 2,
      followers: 0,
      following: 0,
    });
    expect(body.achievements).toEqual(AUTHOR_ACHIEVEMENTS);
    expect(activity.map((item) => item.id)).toEqual([
      '333-c-later',
      '333-r-later',
      '333-c-own',
      '333-r-own',
    ]);
  });

  it('includes the current restriction', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET banned_at = '2026-12-22T00:00:00.000Z' WHERE id = 'user-author'`,
    ).run();

    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));

    expect(body.restriction).toEqual({ until: 'permanent' });
  });

  it('limits activity to the newest items', async () => {
    const statements = [];
    for (let index = 0; index < PROFILE_ACTIVITY_LIMIT + 3; index += 1) {
      const id = `extra-r-${String(index).padStart(2, '0')}`;
      statements.push(
        workerEnv.DB.prepare(
          `INSERT INTO regions
            (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
           VALUES (?, '333', 0, 0.1, 0.1, 0.2, 0.1, ?, ?, 'user-author')`,
        ).bind(
          id,
          `text-${index}`,
          `2026-12-22T00:${String(index).padStart(2, '0')}:00.000Z`,
        ),
      );
    }
    await workerEnv.DB.batch(statements);

    const response = await getProfile('user-author', AUTHOR_TOKEN);
    const body = readRecord(await readJson(response));
    const activity = readRecordList(body.activity);

    expect(activity).toHaveLength(PROFILE_ACTIVITY_LIMIT);
    expect(readString(activity[0]?.id)).toBe('extra-r-22');
    expect(activity.at(-1)?.id).toBe('extra-r-03');
    expect(body.counts).toEqual({
      regions: 2 + PROFILE_ACTIVITY_LIMIT + 3,
      translations: 2,
      followers: 0,
      following: 0,
    });
  });

  it('shows stored achievements and tags from role on a public profile', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET profile_visibility = 'public' WHERE id = 'user-author'`,
    ).run();

    const author = readRecord(
      await readJson(await getProfile('user-author', null)),
    );
    expect(author.achievements).toEqual(AUTHOR_ACHIEVEMENTS);
    expect(author.tags).toEqual([]);

    await workerEnv.DB.prepare(
      `UPDATE users SET profile_visibility = 'public' WHERE id = 'user-mod'`,
    ).run();
    const moderator = readRecord(
      await readJson(await getProfile('user-mod', null)),
    );
    expect(moderator.achievements).toEqual([]);
    expect(moderator.tags).toEqual(['moderator']);
  });

  it('shows follow counts on a public profile and reports viewerFollows', async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `UPDATE users SET profile_visibility = 'public' WHERE id = 'user-author'`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO follows (follower_id, followee_id, created_at)
         VALUES
          ('user-other', 'user-author', '2026-12-20T00:00:00.000Z'),
          ('user-author', 'user-other', '2026-12-21T00:00:00.000Z')`,
      ),
    ]);

    const signedOut = readRecord(
      await readJson(await getProfile('user-author', null)),
    );
    expect(signedOut.counts).toEqual({
      regions: 2,
      translations: 2,
      followers: 1,
      following: 1,
    });
    expect(signedOut.viewerFollows).toBeNull();

    const owner = readRecord(
      await readJson(await getProfile('user-author', AUTHOR_TOKEN)),
    );
    expect(owner.viewerFollows).toBeNull();

    const other = readRecord(
      await readJson(await getProfile('user-author', OTHER_TOKEN)),
    );
    expect(other.viewerFollows).toBe(true);

    await workerEnv.DB.prepare(
      `UPDATE users SET hide_activity = 1 WHERE id = 'user-author'`,
    ).run();
    const hidden = readRecord(
      await readJson(await getProfile('user-author', OTHER_TOKEN)),
    );
    expect(hidden.counts).toEqual({
      regions: 2,
      translations: 2,
      followers: 1,
      following: 1,
    });
    expect(hidden.activityHidden).toBe(true);
  });
});

describe('profile update API', () => {
  beforeEach(async () => {
    await seed();
  });

  it('lets the owner set a bio, mixed links, and privacy', async () => {
    const response = await patchProfile(
      'user-author',
      {
        bio: 'Translator',
        links: [
          'https://twitter.com/Example_1?s=20',
          'https://example.com/about',
        ],
        visibility: 'public',
        hideActivity: true,
      },
      AUTHOR_TOKEN,
    );
    const body = readRecord(await readJson(response));

    expect(response.status).toBe(200);
    expect(body.bio).toBe('Translator');
    expect(body.visibility).toBe('public');
    expect(body.hideActivity).toBe(true);
    expect(body.links).toEqual([
      { url: 'https://x.com/Example_1', platform: 'x' },
      { url: 'https://example.com/about', platform: null },
    ]);
  });

  it('rejects a bad link with its index', async () => {
    const response = await patchProfile(
      'user-author',
      { links: ['https://example.com', 'https://bit.ly/abcd'] },
      AUTHOR_TOKEN,
    );

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({
      error: 'invalid_link',
      index: 1,
    });
  });

  it('rejects a bio that contains a URL', async () => {
    const response = await patchProfile(
      'user-author',
      { bio: 'see https://example.com' },
      AUTHOR_TOKEN,
    );

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'invalid_bio' });
  });

  it('rejects more than 20 links', async () => {
    const links = Array.from(
      { length: 21 },
      (_, index) => `https://example.com/${index}`,
    );
    const response = await patchProfile('user-author', { links }, AUTHOR_TOKEN);

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'too_many_links' });
  });

  it('forbids another user from updating a profile', async () => {
    const response = await patchProfile(
      'user-author',
      { bio: 'Nope' },
      OTHER_TOKEN,
    );

    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'forbidden' });
  });

  it('lets a restricted user change privacy but not bio or links', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET banned_at = '2026-12-22T00:00:00.000Z' WHERE id = 'user-author'`,
    ).run();

    const privacy = await patchProfile(
      'user-author',
      { visibility: 'public' },
      AUTHOR_TOKEN,
    );
    expect(privacy.status).toBe(200);

    const bio = await patchProfile(
      'user-author',
      { bio: 'Nope' },
      AUTHOR_TOKEN,
    );
    expect(bio.status).toBe(403);
    expect(await readJson(bio)).toEqual({
      error: 'restricted',
      until: 'permanent',
    });
  });

  it('rate-limits bio and link edits', async () => {
    const now = new Date().toISOString();
    for (let index = 0; index < PROFILE_CHANGE_RATE_LIMIT; index += 1) {
      await workerEnv.DB.prepare(
        `INSERT INTO profile_changes (user_id, at) VALUES ('user-author', ?)`,
      )
        .bind(now)
        .run();
    }

    const response = await patchProfile(
      'user-author',
      { bio: 'Later' },
      AUTHOR_TOKEN,
    );
    expect(response.status).toBe(429);
    expect(await readJson(response)).toEqual({ error: 'rate_limited' });
  });
});

describe('profile works and moderation', () => {
  beforeEach(async () => {
    await seed();
    await workerEnv.DB.prepare(
      `INSERT INTO posts (illust_id, title, artist_name, artist_id, r18, updated_at)
       VALUES ('333', 'Three pages', 'Artist B', '12', 0, '2026-12-20T00:00:00.000Z')`,
    ).run();
  });

  it('lists translated works for a visible profile', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users SET profile_visibility = 'public' WHERE id = 'user-author'`,
    ).run();

    const response = await fetchWorker('/v1/users/user-author/works');
    const body = readRecord(await readJson(response));
    const entries = readRecordList(body.entries);

    expect(response.status).toBe(200);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.illustId).toBe('333');
    expect(entries[0]?.post).toEqual({
      title: 'Three pages',
      artistName: 'Artist B',
      artistId: '12',
      r18: false,
    });
  });

  it('omits works when a public profile hides activity', async () => {
    await workerEnv.DB.prepare(
      `UPDATE users
       SET profile_visibility = 'public', hide_activity = 1
       WHERE id = 'user-author'`,
    ).run();

    const visitor = await fetchWorker('/v1/users/user-author/works');
    expect(visitor.status).toBe(200);
    expect(await readJson(visitor)).toEqual({ entries: [], nextCursor: null });

    const owner = await fetchWorker('/v1/users/user-author/works', {
      headers: { Authorization: `Bearer ${AUTHOR_TOKEN}` },
    });
    const body = readRecord(await readJson(owner));
    expect(readRecordList(body.entries)).toHaveLength(1);
  });

  it('paginates translated works', async () => {
    const statements = [];
    for (let index = 0; index < 21; index += 1) {
      const illustId = String(1000 + index);
      statements.push(
        workerEnv.DB.prepare(
          `INSERT INTO regions
            (id, illust_id, page_index, x, y, width, height, original, created_at, author_id)
           VALUES (?, ?, 0, 0.1, 0.1, 0.2, 0.1, 'text', ?, 'user-author')`,
        ).bind(
          `work-r-${index}`,
          illustId,
          `2026-12-23T00:${String(index).padStart(2, '0')}:00.000Z`,
        ),
        workerEnv.DB.prepare(
          `INSERT INTO candidates
            (id, region_id, language, text, author_id, created_at)
           VALUES (?, ?, 'en', 'Text', 'user-author', ?)`,
        ).bind(
          `work-c-${index}`,
          `work-r-${index}`,
          `2026-12-23T00:${String(index).padStart(2, '0')}:00.000Z`,
        ),
      );
    }
    await workerEnv.DB.batch(statements);

    const first = readRecord(
      await readJson(
        await fetchWorker('/v1/users/user-author/works', {
          headers: { Authorization: `Bearer ${AUTHOR_TOKEN}` },
        }),
      ),
    );
    expect(readRecordList(first.entries)).toHaveLength(20);
    expect(typeof first.nextCursor).toBe('string');

    const second = readRecord(
      await readJson(
        await fetchWorker(
          `/v1/users/user-author/works?cursor=${encodeURIComponent(String(first.nextCursor))}`,
          { headers: { Authorization: `Bearer ${AUTHOR_TOKEN}` } },
        ),
      ),
    );
    expect(readRecordList(second.entries).length).toBeGreaterThan(0);
    expect(second.nextCursor).toBeNull();
  });

  it('includes deleted contributions and restriction history for a moderator', async () => {
    await workerEnv.DB.prepare(
      `INSERT INTO moderation_actions
        (id, actor_id, action, target_type, target_id, until, created_at)
       VALUES ('act-timeout', 'user-mod', 'timeout', 'user', 'user-author', '2026-12-23T00:00:00.000Z', '2026-12-22T00:00:00.000Z')`,
    ).run();

    const moderator = readRecord(
      await readJson(await getProfile('user-author', MOD_TOKEN)),
    );
    const moderation = readRecord(moderator.moderation);
    const deleted = readRecordList(moderation.deleted);
    const restrictions = readRecordList(moderation.restrictions);

    expect(deleted.map((item) => item.id).sort()).toEqual([
      '333-c-deleted',
      '333-r-deleted',
    ]);
    expect(deleted.every((item) => item.deletedBy === 'user_mod')).toBe(true);
    expect(restrictions).toEqual([
      {
        action: 'timeout',
        until: '2026-12-23T00:00:00.000Z',
        createdAt: '2026-12-22T00:00:00.000Z',
        moderator: { id: 'user-mod', name: 'user_mod' },
      },
    ]);

    const owner = readRecord(
      await readJson(await getProfile('user-author', AUTHOR_TOKEN)),
    );
    expect(owner).not.toHaveProperty('moderation');
  });

  it('clears another user bio and links and writes clear_profile', async () => {
    expect(
      (
        await patchProfile(
          'user-author',
          {
            bio: 'Hello',
            links: ['https://example.com'],
          },
          AUTHOR_TOKEN,
        )
      ).status,
    ).toBe(200);

    const cleared = await fetchWorker('/v1/users/user-author/about', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${MOD_TOKEN}` },
    });
    expect(cleared.status).toBe(200);

    const profile = readRecord(
      await readJson(await getProfile('user-author', AUTHOR_TOKEN)),
    );
    expect(profile.bio).toBeNull();
    expect(profile.links).toEqual([]);

    const action = await workerEnv.DB.prepare(
      `SELECT action, target_type, target_id FROM moderation_actions
       WHERE action = 'clear_profile'`,
    ).first<{ action: string; target_type: string; target_id: string }>();
    expect(action).toEqual({
      action: 'clear_profile',
      target_type: 'user',
      target_id: 'user-author',
    });
  });

  it('blocks a moderator from clearing their own profile or another moderator', async () => {
    const self = await fetchWorker('/v1/users/user-mod/about', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${MOD_TOKEN}` },
    });
    expect(self.status).toBe(403);

    await workerEnv.DB.prepare(
      `UPDATE users SET role = 'moderator' WHERE id = 'user-other'`,
    ).run();
    const other = await fetchWorker('/v1/users/user-other/about', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${MOD_TOKEN}` },
    });
    expect(other.status).toBe(403);
    expect(await readJson(other)).toEqual({ error: 'cannot_restrict' });
  });

  it('forbids a non-moderator from clearing a profile', async () => {
    const response = await fetchWorker('/v1/users/user-author/about', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${OTHER_TOKEN}` },
    });
    expect(response.status).toBe(403);
    expect(await readJson(response)).toEqual({ error: 'forbidden' });
  });
});
