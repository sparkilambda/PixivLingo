import { describe, expect, it } from 'vitest';
import { FIXTURE_MARKER, type FixturePost } from '../../fixtures/posts';
import { wilsonLowerBound } from '../ranking';
import type { Result, TranslationDraft } from '../types';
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
  post: {
    title: 'Custom fixture',
    artistName: 'Fixture artist',
    artistId: '5',
    r18: false,
  },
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
      authorName: 'author-custom',
    },
  ],
};

function valueOf<T>(result: Result<T, string>): T {
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.value;
}

describe('MockProvider', () => {
  const provider = new MockProvider();

  it('returns no regions or translations for an unknown artwork', async () => {
    expect(valueOf(await provider.getRegions('missing', []))).toEqual([]);
    expect(
      valueOf(await provider.getTranslations('missing', '111-r1')),
    ).toEqual([]);
  });

  it('returns no translations for an unknown region', async () => {
    expect(valueOf(await provider.getTranslations('111', 'missing'))).toEqual(
      [],
    );
  });

  it('orders candidates by score descending and breaks ties by id', async () => {
    const scored = valueOf(await provider.getTranslations('111', '111-r1'));
    expect(scored.map((candidate) => candidate.id)).toEqual([
      '111-c-en',
      '111-c-pt',
      '111-c-es',
    ]);

    const tied = valueOf(await provider.getTranslations('333', '333-r2'));
    expect(tied.map((candidate) => candidate.id)).toEqual([
      '333-c-r2-en-a',
      '333-c-r2-en-b',
    ]);
  });

  it('attaches the top preview per requested language', async () => {
    const regions = valueOf(await provider.getRegions('111', ['pt', 'en']));
    const translations = valueOf(
      await provider.getTranslations('111', '111-r1'),
    );

    expect(regions[0]?.previews).toEqual([
      {
        id: translations.find((candidate) => candidate.language === 'pt')?.id,
        language: 'pt',
        text: 'Olá',
      },
      {
        id: translations.find((candidate) => candidate.language === 'en')?.id,
        language: 'en',
        text: 'Hello',
      },
    ]);
  });

  it('returns every language for a region', async () => {
    const candidates = valueOf(await provider.getTranslations('111', '111-r1'));

    expect(candidates.map((candidate) => candidate.language).sort()).toEqual([
      'en',
      'es',
      'pt',
    ]);
  });

  it('returns copies so a caller cannot change later results', async () => {
    const regions = valueOf(await provider.getRegions('111', []));
    const first = regions[0];
    expect(first).toBeDefined();
    first!.original = 'changed';
    first!.box.x = 0.99;
    regions.pop();

    const again = valueOf(await provider.getRegions('111', []));
    expect(again).toHaveLength(1);
    expect(again[0]?.original).toBe('こんにちは');
    expect(again[0]?.box.x).toBe(0.08);

    const translations = valueOf(
      await provider.getTranslations('111', '111-r1'),
    );
    translations[0]!.text = 'changed';
    translations.pop();

    const translationsAgain = valueOf(
      await provider.getTranslations('111', '111-r1'),
    );
    expect(translationsAgain).toHaveLength(3);
    expect(translationsAgain[0]?.text).toBe('Hello');
  });

  it('rejects a vote on an unknown candidate', async () => {
    await expect(provider.rate('missing', 1)).resolves.toEqual({
      ok: false,
      error: 'not_found',
    });
  });

  it('stores, changes, and clears a vote', async () => {
    const votes = createMemoryVoteStore();
    const mock = new MockProvider(
      undefined,
      createMemorySubmissionStore(),
      votes,
    );

    await expect(mock.rate('111-c-es', 1)).resolves.toEqual({
      ok: true,
      value: { counted: true },
    });
    expect(await votes.load()).toEqual({ '111-c-es': 1 });

    const afterUp = valueOf(await mock.getTranslations('111', '111-r1'));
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
    const afterDown = valueOf(await mock.getTranslations('111', '111-r1'));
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
    const submitted = valueOf(
      await mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: '111-r1',
        language: 'en',
        text: 'Hi',
        flags: [],
      }),
    );

    await expect(mock.rate(submitted.candidateId ?? '', 1)).resolves.toEqual({
      ok: false,
      error: 'own_candidate',
    });
  });

  it('adds a stored vote to the fixture counts', async () => {
    const votes = createMemoryVoteStore({ '111-c-en': 1 });
    const mock = new MockProvider(
      undefined,
      createMemorySubmissionStore(),
      votes,
    );
    const translations = valueOf(await mock.getTranslations('111', '111-r1'));
    const hello = translations.find((candidate) => candidate.id === '111-c-en');

    expect(hello).toMatchObject({
      upvotes: 11,
      downvotes: 0,
      myVote: 1,
    });
  });

  it('stores a region submitted with only the original text', async () => {
    const mock = new MockProvider();
    const result = valueOf(await mock.submit(missingDraft));
    const regions = valueOf(await mock.getRegions('missing', []));

    expect(result.regionId).toMatch(/^mock-r-/);
    expect(result.candidateId).toBeUndefined();
    expect(regions).toEqual([
      expect.objectContaining({
        id: result.regionId,
        original: 'なし',
        illustId: 'missing',
      }),
    ]);
    expect(
      valueOf(await mock.getTranslations('missing', result.regionId)),
    ).toEqual([]);
  });

  it('stores a region without creating a translation', async () => {
    const mock = new MockProvider();
    const result = valueOf(
      await mock.submit({
        kind: 'region',
        illustId: '111',
        pageIndex: 0,
        box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
        original: 'ありがとう',
        flags: [],
      }),
    );

    expect(result.candidateId).toBeUndefined();
    expect(valueOf(await mock.getTranslations('111', result.regionId))).toEqual(
      [],
    );
  });

  it('stores line breaks in the original and translation', async () => {
    const mock = new MockProvider();
    const region = valueOf(
      await mock.submit({
        kind: 'region',
        illustId: '111',
        pageIndex: 0,
        box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
        original: 'こん\nにちは',
        flags: [],
      }),
    );
    await mock.submit({
      kind: 'translation',
      illustId: '111',
      regionId: region.regionId,
      language: 'en',
      text: 'Hello\nthere',
      flags: [],
    });

    expect(valueOf(await mock.getRegions('111', []))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: region.regionId,
          original: 'こん\nにちは',
        }),
      ]),
    );
    expect(valueOf(await mock.getTranslations('111', region.regionId))).toEqual(
      [expect.objectContaining({ text: 'Hello\nthere' })],
    );
  });

  it('adds a candidate to a fixture region', async () => {
    const mock = new MockProvider();
    const result = valueOf(
      await mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: '111-r1',
        language: 'en',
        text: 'Hi',
        flags: [],
      }),
    );
    const translations = valueOf(await mock.getTranslations('111', '111-r1'));

    expect(result.regionId).toBe('111-r1');
    expect(result.candidateId).toMatch(/^mock-c-/);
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
    ).resolves.toEqual({ ok: false, error: 'not_found' });
  });

  it('reads submissions back from the injected store', async () => {
    const store = createMemorySubmissionStore();
    const first = new MockProvider(undefined, store);
    const result = valueOf(await first.submit(missingDraft));
    const second = new MockProvider(undefined, store);

    expect(valueOf(await second.getRegions('missing', []))).toEqual([
      expect.objectContaining({ id: result.regionId }),
    ]);
  });

  it('deletes a mock translation and an empty mock region', async () => {
    const mock = new MockProvider();
    const region = valueOf(
      await mock.submit({
        kind: 'region',
        illustId: '111',
        pageIndex: 0,
        box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
        original: '自分',
        flags: [],
      }),
    );
    const translation = valueOf(
      await mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: region.regionId,
        language: 'en',
        text: 'Mine',
        flags: [],
      }),
    );

    await expect(mock.deleteRegion('111', region.regionId)).resolves.toEqual({
      ok: false,
      error: 'has_translations',
    });
    await mock.deleteCandidate(translation.candidateId ?? '');
    expect(valueOf(await mock.getTranslations('111', region.regionId))).toEqual(
      [],
    );
    await mock.deleteRegion('111', region.regionId);
    expect(
      valueOf(await mock.getRegions('111', [])).some(
        (entry) => entry.id === region.regionId,
      ),
    ).toBe(false);
  });

  it('edits a stored region until it has a translation', async () => {
    const mock = new MockProvider();
    const submitted = valueOf(
      await mock.submit({
        kind: 'region',
        illustId: '111',
        pageIndex: 0,
        box: { x: 0.5, y: 0.5, width: 0.2, height: 0.1 },
        original: '自分',
        flags: [],
      }),
    );

    await expect(
      mock.editRegion('111', submitted.regionId, {
        original: '  直した  ',
        box: { x: 0.4, y: 0.4, width: 0.2, height: 0.2 },
      }),
    ).resolves.toEqual({ ok: true });
    expect(
      valueOf(await mock.getRegions('111', [])).find(
        (region) => region.id === submitted.regionId,
      ),
    ).toEqual(
      expect.objectContaining({
        original: '直した',
        box: { x: 0.4, y: 0.4, width: 0.2, height: 0.2 },
      }),
    );

    const translation = valueOf(
      await mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: submitted.regionId,
        language: 'en',
        text: 'Mine',
        flags: [],
      }),
    );
    await expect(
      mock.editRegion('111', submitted.regionId, { original: 'やあ' }),
    ).resolves.toEqual({
      ok: false,
      error: 'has_translations',
    });
    await mock.deleteCandidate(translation.candidateId ?? '');
    await expect(
      mock.editRegion('111', submitted.regionId, { original: 'やあ' }),
    ).resolves.toEqual({ ok: true });

    await expect(
      mock.editRegion('111', '111-r1', { original: 'やあ' }),
    ).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });
    await expect(
      mock.editRegion('111', submitted.regionId, { original: '   ' }),
    ).resolves.toEqual({
      ok: false,
      error: 'invalid',
    });
    await expect(
      mock.editRegion('111', 'missing', { original: 'やあ' }),
    ).resolves.toEqual({
      ok: false,
      error: 'not_found',
    });
  });

  it('refuses to delete fixture items or restrict a user', async () => {
    const mock = new MockProvider();

    await expect(mock.deleteCandidate('111-c-en')).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });
    await expect(mock.deleteRegion('111', '111-r1')).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });
    await expect(mock.restrictUser('user-1', 'ban')).resolves.toEqual({
      ok: false,
      error: 'unsupported',
    });
  });

  it('builds a profile for the local mock user from submissions', async () => {
    const mock = new MockProvider();
    const region = valueOf(
      await mock.submit({
        kind: 'region',
        illustId: '111',
        pageIndex: 0,
        box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
        original: '自分',
        flags: [],
      }),
    );
    const translation = valueOf(
      await mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: '111-r1',
        language: 'en',
        text: 'Mine',
        flags: [],
      }),
    );

    await expect(mock.getProfile('you')).resolves.toEqual({
      ok: true,
      value: {
        id: 'you',
        username: 'you',
        displayName: null,
        role: 'user',
        joinedAt: null,
        counts: {
          regions: 1,
          translations: 1,
          followers: 0,
          following: 0,
        },
        achievements: [
          {
            id: 'translations',
            level: 1,
            history: [
              {
                level: 1,
                unlockedAt: '2026-12-26T00:00:00.000Z',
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
                unlockedAt: '2026-12-26T00:00:00.000Z',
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
        visibility: 'private',
        hideActivity: false,
        activityHidden: false,
        activity: [
          {
            kind: 'translation',
            id: translation.candidateId,
            illustId: '111',
            regionId: '111-r1',
            language: 'en',
            text: 'Mine',
            createdAt: null,
          },
          {
            kind: 'region',
            id: region.regionId,
            illustId: '111',
            regionId: region.regionId,
            text: '自分',
            createdAt: null,
          },
        ],
      },
    });
    await expect(mock.getProfile('someone-else')).resolves.toEqual({
      ok: false,
      error: 'private',
    });
  });

  it('returns empty knowledge', async () => {
    expect(await provider.getKnowledge()).toEqual({ entries: [] });
  });

  it('stores mock profile settings for the local user', async () => {
    const mock = new MockProvider();
    await expect(
      mock.updateProfile({
        bio: 'Hello',
        links: ['https://twitter.com/Example_1?s=20'],
        visibility: 'public',
        hideActivity: true,
      }),
    ).resolves.toMatchObject({
      ok: true,
      value: {
        bio: 'Hello',
        links: [{ url: 'https://x.com/Example_1', platform: 'x' }],
        visibility: 'public',
        hideActivity: true,
      },
    });
    await expect(mock.clearProfile('you')).resolves.toEqual({
      ok: false,
      error: 'unsupported',
    });
    await expect(mock.setFollow('user-1', true)).resolves.toEqual({
      ok: false,
      error: 'unsupported',
    });
  });

  it('sets a mock display name and shows it on later reads', async () => {
    const mock = new MockProvider();
    await expect(mock.setDisplayName('  Reader ')).resolves.toEqual({
      ok: true,
      value: { displayName: 'Reader' },
    });
    await expect(mock.getProfile('you')).resolves.toMatchObject({
      ok: true,
      value: { displayName: 'Reader' },
    });

    const submitted = valueOf(
      await mock.submit({
        kind: 'translation',
        illustId: '111',
        regionId: '111-r1',
        language: 'en',
        text: 'Mine',
        flags: [],
      }),
    );
    const translations = valueOf(await mock.getTranslations('111', '111-r1'));
    expect(
      translations.find((candidate) => candidate.id === submitted.candidateId)
        ?.authorName,
    ).toBe('Reader');
    expect(
      translations.find((candidate) => candidate.id === '111-c-en')?.authorName,
    ).toBe('author-a');

    await expect(mock.setDisplayName('x')).resolves.toEqual({
      ok: false,
      error: 'invalid',
    });
    await expect(mock.setDisplayName(null)).resolves.toEqual({
      ok: true,
      value: { displayName: null },
    });
  });

  it('serves an injected custom post', async () => {
    const custom = new MockProvider([customPost]);

    expect(valueOf(await custom.getRegions('111', []))).toEqual([]);
    expect(valueOf(await custom.getRegions('custom', []))).toEqual(
      customPost.regions,
    );
    expect(
      valueOf(await custom.getTranslations('custom', 'custom-r1')),
    ).toEqual([{ ...customPost.candidates[0], myVote: null }]);
  });

  it('stores a mock translation report and rejects a duplicate', async () => {
    const mock = new MockProvider();
    const created = await mock.createReport({
      kind: 'translation',
      candidateId: '111-c-en',
      reason: 'wrong',
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.id.length).toBeGreaterThan(0);
    }
    await expect(
      mock.createReport({
        kind: 'translation',
        candidateId: '111-c-en',
        reason: 'spam',
      }),
    ).resolves.toEqual({ ok: false, error: 'already_reported' });
    await expect(mock.listReports()).resolves.toEqual({
      ok: false,
      error: 'unsupported',
    });
  });

  it('toggles a mock request and moves the count between languages', async () => {
    const mock = new MockProvider();
    await expect(mock.getRequests('111')).resolves.toEqual({
      ok: true,
      value: { counts: { en: 3, es: 1 }, mine: null },
    });
    await expect(mock.setRequest('111', 'en')).resolves.toEqual({
      ok: true,
      value: { counts: { en: 4, es: 1 }, mine: 'en' },
    });
    await expect(mock.setRequest('111', 'es')).resolves.toEqual({
      ok: true,
      value: { counts: { en: 3, es: 2 }, mine: 'es' },
    });
    await expect(mock.setRequest('111', null)).resolves.toEqual({
      ok: true,
      value: { counts: { en: 3, es: 1 }, mine: null },
    });
  });

  it('lists fixture posts on the mock browse lists', async () => {
    const mock = new MockProvider();
    const translated = await mock.browseTranslated({ following: true });
    expect(translated.ok).toBe(true);
    if (translated.ok) {
      expect(translated.value.entries.map((entry) => entry.illustId)).toEqual(
        expect.arrayContaining(['111', '333', '127177883']),
      );
      expect(
        translated.value.entries.find((entry) => entry.illustId === '111')
          ?.post,
      ).toEqual({
        title: 'Fixture morning',
        artistName: 'Fixture artist A',
        artistId: '99',
        r18: false,
      });
    }

    const requested = await mock.browseRequested({ language: 'en' });
    expect(requested.ok).toBe(true);
    if (requested.ok) {
      expect(requested.value.entries[0]).toMatchObject({
        illustId: '111',
        count: 3,
        hasTranslations: true,
      });
    }

    const recent = await mock.browseRecent({ language: 'en' });
    expect(recent.ok).toBe(true);
    if (recent.ok) {
      expect(recent.value.entries.length).toBeGreaterThan(0);
    }

    const untranslated = await mock.browseUntranslated({ language: 'es' });
    expect(untranslated.ok).toBe(true);
    if (untranslated.ok) {
      expect(
        untranslated.value.entries.some((entry) => entry.regionId === '333-r1'),
      ).toBe(true);
    }
  });

  it('lists translated fixture illusts and omits unknown ids', async () => {
    const mock = new MockProvider();
    await expect(
      mock.getTranslatedIllusts(['111', '333', '999', '111']),
    ).resolves.toEqual({
      ok: true,
      value: [
        { illustId: '111', languages: ['en', 'es', 'pt'] },
        { illustId: '333', languages: ['en', 'pt'] },
      ],
    });
  });

  it('stores a mock region-edit suggestion', async () => {
    const mock = new MockProvider();
    const created = await mock.createReport({
      kind: 'region_edit',
      regionId: '111-r1',
      original: 'こんばんは',
      box: { x: 0.2, y: 0.2, width: 0.2, height: 0.1 },
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.id.length).toBeGreaterThan(0);
    }
  });
});
