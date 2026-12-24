import { describe, expect, it } from 'vitest';
import { wilsonLowerBound } from './ranking';
import type { TranslationCandidate } from './types';
import { orderOthers, pickCandidate, pickPreview } from './translation';

function candidate(
  partial: Pick<TranslationCandidate, 'id' | 'language' | 'text'> & {
    upvotes: number;
    downvotes?: number;
  },
): TranslationCandidate {
  const downvotes = partial.downvotes ?? 0;
  return {
    regionId: '111-r1',
    authorId: 'author-a',
    authorName: 'author-a',
    id: partial.id,
    language: partial.language,
    text: partial.text,
    upvotes: partial.upvotes,
    downvotes,
    score: wilsonLowerBound(partial.upvotes, downvotes),
  };
}

const hello = candidate({
  id: '111-c-en',
  language: 'en',
  text: 'Hello',
  upvotes: 10,
});
const ola = candidate({
  id: '111-c-pt',
  language: 'pt',
  text: 'Olá',
  upvotes: 8,
});
const hola = candidate({
  id: '111-c-es',
  language: 'es',
  text: 'Hola',
  upvotes: 5,
});
const farewell = candidate({
  id: '333-c-r2-en-a',
  language: 'en',
  text: 'Farewell',
  upvotes: 6,
});
const goodbye = candidate({
  id: '333-c-r2-en-b',
  language: 'en',
  text: 'Goodbye',
  upvotes: 6,
});

describe('pickCandidate', () => {
  it('uses the second language when the first is missing', () => {
    expect(pickCandidate([hello, ola], ['es', 'pt', 'en'])).toEqual(ola);
  });

  it('returns null when no listed language is present', () => {
    expect(pickCandidate([ola], ['en'])).toBeNull();
  });

  it('returns null for an empty candidate list', () => {
    expect(pickCandidate([], ['en', 'pt'])).toBeNull();
  });

  it('breaks a score tie within a language by id', () => {
    expect(pickCandidate([goodbye, farewell], ['en'])).toEqual(farewell);
  });
});

describe('pickPreview', () => {
  const previews = [
    { id: '111-c-pt', language: 'pt', text: 'Olá' },
    { id: '111-c-en', language: 'en', text: 'Hello' },
  ];

  it('uses the second language when the first is missing', () => {
    expect(pickPreview(previews, ['es', 'pt', 'en'])).toEqual(previews[0]);
  });

  it('returns null when no listed language is present', () => {
    expect(pickPreview(previews, ['es'])).toBeNull();
  });
});

describe('orderOthers', () => {
  it('lists selected languages first, then the rest, each by score', () => {
    expect(
      orderOthers([hello, ola, hola], ['pt', 'es'], '111-c-pt').map(
        (entry) => entry.id,
      ),
    ).toEqual(['111-c-es', '111-c-en']);
  });

  it('keeps every candidate when none was shown', () => {
    expect(
      orderOthers([hello, ola, hola], ['en'], null).map((entry) => entry.id),
    ).toEqual(['111-c-en', '111-c-es', '111-c-pt']);
  });
});
