import { describe, expect, it } from 'vitest';
import { parseUserProfile } from './profile';

const profile = {
  id: 'user-1',
  username: 'reader',
  displayName: null,
  role: 'user',
  joinedAt: '2026-01-01T00:00:00.000Z',
  counts: { regions: 1, translations: 1 },
  restriction: null,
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
        activity: [{ kind: 'region', id: 'r1' }],
      }),
    ).toBeNull();
  });
});
