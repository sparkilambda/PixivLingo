import { describe, expect, it } from 'vitest';
import { FIXTURE_MARKER, type FixturePost } from '../../fixtures/posts';
import { wilsonLowerBound } from '../ranking';
import type { TranslationDraft } from '../types';
import {
  createMemorySubmissionStore,
  createMemoryVoteStore,
  MockProvider,
} from './mock';

const missingDraft: TranslationDraft = {
  kind: 'region',
  illustId: 'missing',
  pageIndex: 0,
  box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
  original: 'なし',
  flags: [],
};

const customPost: FixturePost = {
  illustId: 'custom',
  pageCount: 1,
  marker: FIXTURE_MARKER,
  regions: [
    {
      id: 'custom-r1',
      illustId: 'custom',
      pageIndex: 0,
      box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      original: 'カスタム',
    },
  ],
  candidates: [
    {
      id: 'custom-c1',
      regionId: 'custom-r1',
      language: 'en',
      text: 'Custom',
      upvotes: 1,
      downvotes: 0,
      score: wilsonLowerBound(1, 0),
      authorId: 'author-custom',
    },
  ],
};

describe('MockProvider', () => {
  const provider = new MockProvider();

  it('returns no regions or translations for an unknown artwork', async () => {
    expect(await provider.getRegions('missing')).toEqual([]);
    expect(await provider.getTranslations('missing', '111-r1')).toEqual([]);
  });

  it('returns no translations for an unknown region', async () => {
    expect(await provider.getTranslations('111', 'missing')).toEqual([]);
  });

  it('orders candidates by score descending and breaks ties by id', async () => {
    const scored = await provider.getTranslations('111', '111-r1');
    expect(scored.map((candidate) => candidate.id)).toEqual([
      '111-c-en',
      '111-c-pt',
      '111-c-es',
    ]);

    const tied = await provider.getTranslations('333', '333-r2');
    expect(tied.map((candidate) => candidate.id)).toEqual([
      '333-c-r2-en-a',
      '333-c-r2-en-b',
    ]);
  });

  it('returns every language for a region', async () => {
    const candidates = await provider.getTranslations('111', '111-r1');

    expect(candidates.map((candidate) => candidate.language).sort()).toEqual([
      'en',
      'es',
      'pt',
    ]);
  });

  it('returns copies so a caller cannot change later results', async () => {
    const regions = await provider.getRegions('111');
    const first = regions[0];
    expect(first).toBeDefined();
    first!.original = 'changed';
    first!.box.x = 0.99;
    regions.pop();

    const again = await provider.getRegions('111');
    expect(again).toHaveLength(1);
    expect(again[0]?.original).toBe('こんにちは');
    expect(again[0]?.box.x).toBe(0.08);

    const translations = await provider.getTranslations('111', '111-r1');
    translations[0]!.text = 'changed';
    translations.pop();

    const translationsAgain = await provider.getTranslations('111', '111-r1');
    expect(translationsAgain).toHaveLength(3);
    expect(translationsAgain[0]?.text).toBe('Hello');
  });

  it('rejects a vote on an unknown candidate', async () => {
    await expect(provider.rate('missing', 1)).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  it('stores, changes, and clears a vote', async () => {
    const votes = createMemoryVoteStore();
    const mock = new MockProvider(
      undefined,
      createMemorySubmissionStore(),
      votes,
    );

    await expect(mock.rate('111-c-es', 1)).resolves.toEqual({ counted: true });
    expect(await votes.load()).toEqual({ '111-c-es': 1 });

    const afterUp = await mock.getTranslations('111', '111-r1');
    expect(afterUp.map((candidate) => candidate.id)).toEqual([
      '111-c-en',
      '111-c-pt',
      '111-c-es',
    ]);
    expect(
      afterUp.find((candidate) => candidate.id === '111-c-es'),
    ).toMatchObject({
      upvotes: 6,
      myVote: 1,
    });

    await mock.rate('111-c-es', -1);
    expect(await votes.load()).toEqual({ '111-c-es': -1 });
    const afterDown = await mock.getTranslations('111', '111-r1');
    expect(
      afterDown.find((candidate) => candidate.id === '111-c-es'),
    ).toMatchObject({
      upvotes: 5,
      downvotes: 1,
      myVote: -1,
    });

    await mock.rate('111-c-es', null);
    expect(await votes.load()).toEqual({});
  });

  it('rejects a vote on a mock submission', async () => {
    const mock = new MockProvider();
    const submitted = await mock.submit({
      kind: 'translation',
      illustId: '111',
      regionId: '111-r1',
      language: 'en',
      text: 'Hi',
      flags: [],
    });

    await expect(
      mock.rate(submitted.candidateId ?? '', 1),
    ).rejects.toMatchObject({ code: 'own_candidate' });
  });

  it('adds a stored vote to the fixture counts', async () => {
    const votes = createMemoryVoteStore({ '111-c-en': 1 });
    const mock = new MockProvider(
      undefined,
      createMemorySubmissionStore(),
      votes,
    );
    const translations = await mock.getTranslations('111', '111-r1');
    const hello = translations.find((candidate) => candidate.id === '111-c-en');

    expect(hello).toMatchObject({
      upvotes: 11,
      downvotes: 0,
      myVote: 1,
    });
  });

  it('stores a region submitted with only the original text', async () => {
    const mock = new MockProvider();
    const result = await mock.submit(missingDraft);
    const regions = await mock.getRegions('missing');

    expect(result.regionId).toMatch(/^mock-r-/);
    expect(result.candidateId).toBeUndefined();
    expect(regions).toEqual([
      expect.objectContaining({
        id: result.regionId,
        original: 'なし',
        illustId: 'missing',
      }),
    ]);
    expect(await mock.getTranslations('missing', result.regionId)).toEqual([]);
  });

  it('stores a region without creating a translation', async () => {
    const mock = new MockProvider();
    const result = await mock.submit({
      kind: 'region',
      illustId: '111',
      pageIndex: 0,
      box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
      original: 'ありがとう',
      flags: [],
    });

    expect(result.candidateId).toBeUndefined();
    expect(await mock.getTranslations('111', result.regionId)).toEqual([]);
  });

  it('stores line breaks in the original and translation', async () => {
    const mock = new MockProvider();
    const region = await mock.submit({
      kind: 'region',
      illustId: '111',
      pageIndex: 0,
      box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
      original: 'こん\nにちは',
      flags: [],
    });
    await mock.submit({
      kind: 'translation',
      illustId: '111',
      regionId: region.regionId,
      language: 'en',
      text: 'Hello\nthere',
      flags: [],
    });

    expect(await mock.getRegions('111')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: region.regionId,
          original: 'こん\nにちは',
        }),
      ]),
    );
    expect(await mock.getTranslations('111', region.regionId)).toEqual([
      expect.objectContaining({ text: 'Hello\nthere' }),
    ]);
  });

  it('adds a candidate to a fixture region', async () => {
    const mock = new MockProvider();
    const result = await mock.submit({
      kind: 'translation',
      illustId: '111',
      regionId: '111-r1',
      language: 'en',
      text: 'Hi',
      flags: [],
    });
    const translations = await mock.getTranslations('111', '111-r1');

    expect(result).toEqual({
      regionId: '111-r1',
      candidateId: expect.stringMatching(/^mock-c-/),
    });
    expect(translations.some((candidate) => candidate.text === 'Hi')).toBe(
      true,
    );
  });

  it('rejects a candidate for an unknown region', async () => {
    const mock = new MockProvider();
    await expect(
      mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: 'missing',
        language: 'en',
        text: 'Nope',
        flags: [],
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('reads submissions back from the injected store', async () => {
    const store = createMemorySubmissionStore();
    const first = new MockProvider(undefined, store);
    const result = await first.submit(missingDraft);
    const second = new MockProvider(undefined, store);

    expect(await second.getRegions('missing')).toEqual([
      expect.objectContaining({ id: result.regionId }),
    ]);
  });

  it('deletes a mock translation and an empty mock region', async () => {
    const mock = new MockProvider();
    const region = await mock.submit({
      kind: 'region',
      illustId: '111',
      pageIndex: 0,
      box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
      original: '自分',
      flags: [],
    });
    const translation = await mock.submit({
      kind: 'translation',
      illustId: '111',
      regionId: region.regionId,
      language: 'en',
      text: 'Mine',
      flags: [],
    });

    await expect(
      mock.deleteRegion('111', region.regionId),
    ).rejects.toMatchObject({ code: 'has_translations' });
    await mock.deleteCandidate(translation.candidateId ?? '');
    expect(await mock.getTranslations('111', region.regionId)).toEqual([]);
    await mock.deleteRegion('111', region.regionId);
    expect(
      (await mock.getRegions('111')).some(
        (entry) => entry.id === region.regionId,
      ),
    ).toBe(false);
  });

  it('refuses to delete fixture items or restrict a user', async () => {
    const mock = new MockProvider();

    await expect(mock.deleteCandidate('111-c-en')).rejects.toMatchObject({
      code: 'forbidden',
    });
    await expect(mock.deleteRegion('111', '111-r1')).rejects.toMatchObject({
      code: 'forbidden',
    });
    await expect(mock.restrictUser('user-1', 'ban')).rejects.toMatchObject({
      code: 'unsupported',
    });
  });

  it('returns empty knowledge', async () => {
    expect(await provider.getKnowledge()).toEqual({ entries: [] });
  });

  it('serves an injected custom post', async () => {
    const custom = new MockProvider([customPost]);

    expect(await custom.getRegions('111')).toEqual([]);
    expect(await custom.getRegions('custom')).toEqual(customPost.regions);
    expect(await custom.getTranslations('custom', 'custom-r1')).toEqual([
      { ...customPost.candidates[0], myVote: null },
    ]);
  });
});
