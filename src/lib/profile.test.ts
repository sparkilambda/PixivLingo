import { describe, expect, it } from 'vitest';
import { parseUserProfile } from './profile';

const profile = {
  id: 'user-1',
  username: 'reader',
  displayName: null,
  role: 'user',
  joinedAt: '2026-01-01T00:00:00.000Z',
  counts: { regions: 1, translations: 1, followers: 0, following: 0 },
  achievements: [
    {
      id: 'translations',
      level: 1,
      history: [
        {
          level: 1,
          unlockedAt: '2026-12-20T00:00:00.000Z',
          illustId: '111',
        },
      ],
    },
    {
      id: 'regions',
      level: 1,
      history: [
        {
          level: 1,
          unlockedAt: '2026-12-19T00:00:00.000Z',
          illustId: '111',
        },
      ],
    },
  ],
  tags: [],
  viewerFollows: null,
  restriction: null,
  bio: null,
  links: [],
  visibility: 'private' as const,
  hideActivity: false,
  activityHidden: false,
  activity: [
    {
      kind: 'translation',
      id: 'c1',
      illustId: '111',
      regionId: 'r1',
      language: 'en',
      text: 'Hello',
      createdAt: '2026-12-20T00:00:00.000Z',
    },
  ],
};

describe('parseUserProfile', () => {
  it('accepts a complete profile', () => {
    expect(parseUserProfile(profile)).toEqual(profile);
  });

  it('rejects a malformed profile', () => {
    expect(parseUserProfile(null)).toBeNull();
    expect(parseUserProfile({ ...profile, counts: { regions: 1 } })).toBeNull();
    expect(
      parseUserProfile({
        ...profile,
        counts: { regions: 1, translations: 1 },
      }),
    ).toBeNull();
    expect(parseUserProfile({ ...profile, viewerFollows: 'yes' })).toBeNull();
    expect(
      parseUserProfile({
        ...profile,
        activity: [{ kind: 'region', id: 'r1' }],
      }),
    ).toBeNull();
    expect(parseUserProfile({ ...profile, visibility: 'friends' })).toBeNull();
    expect(
      parseUserProfile({
        ...profile,
        achievements: [{ id: 'unknown', level: 1, history: [] }],
      }),
    ).toBeNull();
    expect(
      parseUserProfile({ ...profile, achievements: undefined }),
    ).toBeNull();
    expect(parseUserProfile({ ...profile, tags: ['admin'] })).toBeNull();
    expect(parseUserProfile({ ...profile, tags: undefined })).toBeNull();
    expect(parseUserProfile({ ...profile, tags: ['moderator'] })?.tags).toEqual(
      ['moderator'],
    );
  });

  it('accepts moderator lists', () => {
    expect(
      parseUserProfile({
        ...profile,
        moderation: {
          deleted: [
            {
              kind: 'region',
              id: 'r-del',
              illustId: '111',
              text: 'gone',
              deletedAt: '2026-12-22T00:00:00.000Z',
              deletedBy: 'Author',
            },
          ],
          restrictions: [
            {
              action: 'timeout',
              until: '2026-12-23T00:00:00.000Z',
              createdAt: '2026-12-22T00:00:00.000Z',
              moderator: { id: 'mod-1', name: 'mod' },
            },
          ],
        },
      })?.moderation?.deleted,
    ).toHaveLength(1);
  });
});
