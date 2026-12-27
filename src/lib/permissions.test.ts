import { describe, expect, it } from 'vitest';
import {
  canDeleteCandidate,
  canDeleteRegion,
  canEditRegion,
  canModerate,
  canReportCandidate,
  canSuggestRegionEdit,
  type Viewer,
} from './permissions';
import type { TranslationCandidate } from './types';

const candidate: TranslationCandidate = {
  id: 'c1',
  regionId: 'r1',
  language: 'en',
  text: 'Hello',
  upvotes: 0,
  downvotes: 0,
  score: 0,
  authorId: 'user-1',
  authorName: 'user-1',
};

const signedIn: Viewer = {
  userId: 'user-1',
  role: 'user',
  source: 'remote',
};

const other: Viewer = {
  userId: 'user-2',
  role: 'user',
  source: 'remote',
};

const moderator: Viewer = {
  userId: 'mod-1',
  role: 'moderator',
  source: 'remote',
};

const mockViewer: Viewer = {
  userId: null,
  role: 'user',
  source: 'mock',
};

describe('permissions', () => {
  it('lets an author delete their own candidate', () => {
    expect(canDeleteCandidate(candidate, signedIn)).toBe(true);
    expect(canDeleteCandidate(candidate, other)).toBe(false);
    expect(
      canDeleteCandidate({ ...candidate, authorId: 'you' }, mockViewer),
    ).toBe(true);
  });

  it('lets a remote moderator delete any candidate', () => {
    expect(canDeleteCandidate(candidate, moderator)).toBe(true);
    expect(
      canDeleteCandidate(candidate, { ...moderator, source: 'mock' }),
    ).toBe(false);
  });

  it('lets an author delete a region only when it has no candidates', () => {
    expect(canDeleteRegion({ authorId: 'user-1' }, [], signedIn)).toBe(true);
    expect(canDeleteRegion({ authorId: 'user-1' }, [candidate], signedIn)).toBe(
      false,
    );
    expect(canDeleteRegion({ authorId: 'you' }, [], mockViewer)).toBe(true);
    expect(canDeleteRegion({ authorId: null }, [], signedIn)).toBe(false);
  });

  it('lets a remote moderator delete any region', () => {
    expect(canDeleteRegion({ authorId: null }, [candidate], moderator)).toBe(
      true,
    );
    expect(canModerate(moderator)).toBe(true);
    expect(canModerate(signedIn)).toBe(false);
    expect(canModerate({ ...moderator, source: 'mock' })).toBe(false);
  });

  it('lets an author edit a region only when it has no candidates', () => {
    expect(canEditRegion({ authorId: 'user-1' }, [], signedIn)).toBe(true);
    expect(canEditRegion({ authorId: 'user-1' }, [candidate], signedIn)).toBe(
      false,
    );
    expect(canEditRegion({ authorId: 'you' }, [], mockViewer)).toBe(true);
    expect(canEditRegion({ authorId: 'user-1' }, [], other)).toBe(false);
  });

  it("lets a signed-in user report someone else's translation", () => {
    expect(canReportCandidate(candidate, other)).toBe(true);
    expect(canReportCandidate(candidate, signedIn)).toBe(false);
    expect(canReportCandidate(candidate, moderator)).toBe(false);
    expect(
      canReportCandidate({ ...candidate, authorId: 'you' }, mockViewer),
    ).toBe(false);
    expect(canReportCandidate(candidate, mockViewer)).toBe(true);
  });

  it('offers Suggest edit only when the user cannot edit the region', () => {
    expect(canSuggestRegionEdit({ authorId: 'user-1' }, [], signedIn)).toBe(
      false,
    );
    expect(
      canSuggestRegionEdit({ authorId: 'user-1' }, [candidate], signedIn),
    ).toBe(true);
    expect(canSuggestRegionEdit({ authorId: 'user-1' }, [], other)).toBe(true);
    expect(
      canSuggestRegionEdit({ authorId: null }, [candidate], moderator),
    ).toBe(false);
  });

  it('lets a remote moderator edit any region', () => {
    expect(canEditRegion({ authorId: null }, [candidate], moderator)).toBe(
      true,
    );
    expect(
      canEditRegion({ authorId: null }, [candidate], {
        ...moderator,
        source: 'mock',
      }),
    ).toBe(false);
  });
});
