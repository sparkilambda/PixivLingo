import { describe, expect, it } from 'vitest';
import { MOCK_AUTHOR_ID } from '../lib/permissions';
import { createContentState, lockedCandidateIds, resetPage } from './state';

describe('resetPage', () => {
  it('clears artwork data and bumps generation counters', () => {
    const state = {
      ...createContentState(),
      currentIllustId: '111',
      regions: [
        {
          id: '111-r1',
          illustId: '111',
          pageIndex: 0,
          box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
          original: 'こんにちは',
        },
      ],
      interaction: { kind: 'open' as const, regionId: '111-r1' },
    };

    const next = resetPage(state);
    expect(next.currentIllustId).toBeNull();
    expect(next.regions).toEqual([]);
    expect(next.interaction).toEqual({ kind: 'idle' });
    expect(next.pageGeneration).toBe(state.pageGeneration + 1);
    expect(next.request).toEqual({
      data: null,
      formOpen: false,
      pending: false,
      message: null,
    });
  });
});

describe('lockedCandidateIds', () => {
  it('locks the viewer’s own candidates and mock submissions', () => {
    const state = {
      ...createContentState(),
      sessionUserId: 'user-1',
      translations: {
        '111-r1': [
          {
            id: 'own',
            regionId: '111-r1',
            language: 'en',
            text: 'Mine',
            upvotes: 0,
            downvotes: 0,
            score: 0,
            authorId: 'user-1',
            authorName: 'user-1',
          },
          {
            id: 'mock',
            regionId: '111-r1',
            language: 'en',
            text: 'Mock',
            upvotes: 0,
            downvotes: 0,
            score: 0,
            authorId: MOCK_AUTHOR_ID,
            authorName: MOCK_AUTHOR_ID,
          },
          {
            id: 'other',
            regionId: '111-r1',
            language: 'en',
            text: 'Other',
            upvotes: 0,
            downvotes: 0,
            score: 0,
            authorId: 'user-2',
            authorName: 'user-2',
          },
        ],
      },
    };

    expect(lockedCandidateIds(state)).toEqual(['own', 'mock']);
  });
});
