import { describe, expect, it } from 'vitest';
import type { FixturePost } from '../../fixtures/posts';
import type { TranslationDraft } from '../types';
import { MockProvider } from './mock';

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
      score: 1,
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

  it('resolves submit and rate for unknown ids without throwing', async () => {
    await expect(provider.submit(missingDraft)).resolves.toEqual({
      regionId: 'mock-pending',
    });
    await expect(provider.rate('missing', 1)).resolves.toBeUndefined();
    await expect(provider.rate('missing', -1)).resolves.toBeUndefined();
  });

  it('returns empty knowledge', async () => {
    expect(await provider.getKnowledge()).toEqual({ entries: [] });
  });

  it('serves an injected custom post', async () => {
    const custom = new MockProvider([customPost]);

    expect(await custom.getRegions('111')).toEqual([]);
    expect(await custom.getRegions('custom')).toEqual(customPost.regions);
    expect(await custom.getTranslations('custom', 'custom-r1')).toEqual(
      customPost.candidates,
    );
  });
});
