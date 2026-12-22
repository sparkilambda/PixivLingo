import { describe, expect, it } from 'vitest';
import { computeFlags, LONG_TEXT_LIMIT } from './moderation';
import type { CandidateDraft, RegionDraft, TextRegion } from './types';

const region: TextRegion = {
  id: '111-r1',
  illustId: '111',
  pageIndex: 0,
  box: { x: 0.1, y: 0.1, width: 0.3, height: 0.2 },
  original: 'こんにちは',
};

const regionDraft: RegionDraft = {
  kind: 'region',
  illustId: '111',
  pageIndex: 0,
  box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
  original: 'さようなら',
  flags: [],
};

const candidateDraft: CandidateDraft = {
  kind: 'translation',
  illustId: '111',
  regionId: '111-r1',
  language: 'en',
  text: 'Hello',
  flags: [],
};

describe('computeFlags', () => {
  it('flags text longer than the limit', () => {
    const flags = computeFlags(
      {
        ...candidateDraft,
        text: ` ${'a'.repeat(LONG_TEXT_LIMIT + 1)} `,
      },
      { regions: [region], candidates: [] },
    );

    expect(flags).toEqual(['long_text']);
  });

  it('does not flag text at the limit', () => {
    const flags = computeFlags(
      { ...candidateDraft, text: 'a'.repeat(LONG_TEXT_LIMIT) },
      { regions: [region], candidates: [] },
    );

    expect(flags).toEqual([]);
  });

  it('flags a region submitted without a translation', () => {
    const flags = computeFlags(regionDraft, {
      regions: [region],
      candidates: [],
    });

    expect(flags).toEqual(['no_translation']);
  });

  it('flags a candidate that matches an existing translation', () => {
    const flags = computeFlags(candidateDraft, {
      regions: [region],
      candidates: [
        {
          id: '111-c-en',
          regionId: '111-r1',
          language: 'en',
          text: '  HELLO  ',
          upvotes: 1,
          downvotes: 0,
          score: 0.2,
          authorId: 'author-a',
          authorName: 'author-a',
        },
      ],
    });

    expect(flags).toEqual(['duplicate']);
  });

  it('flags a region that overlaps an existing region with the same original', () => {
    const flags = computeFlags(
      {
        ...regionDraft,
        original: '  こんにちは ',
        box: { x: 0.2, y: 0.15, width: 0.2, height: 0.1 },
      },
      { regions: [region], candidates: [] },
    );

    expect(flags).toEqual(['no_translation', 'duplicate']);
  });

  it('does not flag a region that shares text but not an overlapping box', () => {
    const flags = computeFlags(
      {
        ...regionDraft,
        original: 'こんにちは',
        box: { x: 0.7, y: 0.7, width: 0.1, height: 0.1 },
      },
      { regions: [region], candidates: [] },
    );

    expect(flags).toEqual(['no_translation']);
  });
});
