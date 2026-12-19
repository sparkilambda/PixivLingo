import type { TextRegion, TranslationCandidate } from '../lib/types';

/** One mock artwork: normalized regions plus every translation candidate. */
export type FixturePost = {
  illustId: string;
  pageCount: number;
  regions: TextRegion[];
  candidates: TranslationCandidate[];
};

const post111: FixturePost = {
  illustId: '111',
  pageCount: 1,
  regions: [
    {
      id: '111-r1',
      illustId: '111',
      pageIndex: 0,
      box: { x: 0.08, y: 0.12, width: 0.42, height: 0.1 },
      original: 'こんにちは',
    },
  ],
  candidates: [
    {
      id: '111-c-en',
      regionId: '111-r1',
      language: 'en',
      text: 'Hello',
      score: 10,
      authorId: 'author-a',
    },
    {
      id: '111-c-pt',
      regionId: '111-r1',
      language: 'pt',
      text: 'Olá',
      score: 8,
      authorId: 'author-c',
    },
    {
      id: '111-c-es',
      regionId: '111-r1',
      language: 'es',
      text: 'Hola',
      score: 5,
      authorId: 'author-b',
    },
  ],
};

const post333: FixturePost = {
  illustId: '333',
  pageCount: 3,
  regions: [
    {
      id: '333-r1',
      illustId: '333',
      pageIndex: 0,
      box: { x: 0.1, y: 0.08, width: 0.35, height: 0.12 },
      original: 'おはよう、今日はいい天気ですね',
    },
    {
      id: '333-r2',
      illustId: '333',
      pageIndex: 0,
      box: { x: 0.55, y: 0.7, width: 0.3, height: 0.1 },
      original: 'さようなら',
    },
    {
      id: '333-r3',
      illustId: '333',
      pageIndex: 2,
      box: { x: 0.2, y: 0.4, width: 0.4, height: 0.12 },
      original: 'ありがとう',
    },
  ],
  candidates: [
    {
      id: '333-c-r1-en',
      regionId: '333-r1',
      language: 'en',
      text: 'Good morning, the weather is nice today',
      score: 7,
      authorId: 'author-a',
    },
    {
      id: '333-c-r1-pt',
      regionId: '333-r1',
      language: 'pt',
      text: 'Bom dia, o tempo está bom hoje',
      score: 4,
      authorId: 'author-c',
    },
    {
      id: '333-c-r2-en-b',
      regionId: '333-r2',
      language: 'en',
      text: 'Goodbye',
      score: 6,
      authorId: 'author-b',
    },
    {
      id: '333-c-r2-en-a',
      regionId: '333-r2',
      language: 'en',
      text: 'Farewell',
      score: 6,
      authorId: 'author-a',
    },
    {
      id: '333-c-r3-pt',
      regionId: '333-r3',
      language: 'pt',
      text: 'Obrigado',
      score: 3,
      authorId: 'author-c',
    },
  ],
};

// Placeholder text and boxes. They will not line up with the real artwork.
const post127177883: FixturePost = {
  illustId: '127177883',
  pageCount: 2,
  regions: [
    {
      id: '127177883-r1',
      illustId: '127177883',
      pageIndex: 0,
      box: { x: 0.15, y: 0.2, width: 0.4, height: 0.12 },
      original: '[placeholder] ページ1',
    },
    {
      id: '127177883-r2',
      illustId: '127177883',
      pageIndex: 1,
      box: { x: 0.2, y: 0.55, width: 0.45, height: 0.12 },
      original: '[placeholder] ページ2',
    },
  ],
  candidates: [
    {
      id: '127177883-c-r1-en',
      regionId: '127177883-r1',
      language: 'en',
      text: '[placeholder] Page 1',
      score: 5,
      authorId: 'author-mock',
    },
    {
      id: '127177883-c-r1-es',
      regionId: '127177883-r1',
      language: 'es',
      text: '[placeholder] Página 1',
      score: 4,
      authorId: 'author-mock',
    },
    {
      id: '127177883-c-r2-en',
      regionId: '127177883-r2',
      language: 'en',
      text: '[placeholder] Page 2',
      score: 5,
      authorId: 'author-mock',
    },
    {
      id: '127177883-c-r2-pt',
      regionId: '127177883-r2',
      language: 'pt',
      text: '[placeholder] Página 2',
      score: 4,
      authorId: 'author-mock',
    },
  ],
};

export const fixturePosts: FixturePost[] = [post111, post333, post127177883];
