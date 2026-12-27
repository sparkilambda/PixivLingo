import { wilsonLowerBound } from '../lib/ranking.ts';
import type { LanguageCode } from '../lib/languages.ts';
import type {
  PostMeta,
  TextRegion,
  TranslationCandidate,
} from '../lib/types.ts';

/** Present in mock bundles so a production scan can prove fixtures were dropped. */
export const FIXTURE_MARKER = 'pixiv-lingo-fixture-marker';

/** One mock artwork: normalized regions plus every translation candidate. */
export type FixturePost = {
  illustId: string;
  pageCount: number;
  marker: typeof FIXTURE_MARKER;
  regions: TextRegion[];
  candidates: TranslationCandidate[];
  /** Base request counts per language, before the local mock user. */
  requestCounts?: Partial<Record<LanguageCode, number>>;
  post: PostMeta;
};

function candidate(
  partial: Omit<
    TranslationCandidate,
    'upvotes' | 'downvotes' | 'score' | 'myVote' | 'authorName'
  > & {
    authorName?: string;
    upvotes: number;
    downvotes?: number;
  },
): TranslationCandidate {
  const downvotes = partial.downvotes ?? 0;
  return {
    id: partial.id,
    regionId: partial.regionId,
    language: partial.language,
    text: partial.text,
    authorId: partial.authorId,
    authorName: partial.authorName ?? partial.authorId,
    upvotes: partial.upvotes,
    downvotes,
    score: wilsonLowerBound(partial.upvotes, downvotes),
  };
}

const post111: FixturePost = {
  illustId: '111',
  pageCount: 1,
  marker: FIXTURE_MARKER,
  requestCounts: { en: 3, es: 1 },
  post: {
    title: 'Fixture morning',
    artistName: 'Fixture artist A',
    artistId: '99',
    r18: false,
  },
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
    candidate({
      id: '111-c-en',
      regionId: '111-r1',
      language: 'en',
      text: 'Hello',
      upvotes: 10,
      authorId: 'author-a',
      authorName: 'author-a',
    }),
    candidate({
      id: '111-c-pt',
      regionId: '111-r1',
      language: 'pt',
      text: 'Olá',
      upvotes: 8,
      authorId: 'author-c',
      authorName: 'author-c',
    }),
    candidate({
      id: '111-c-es',
      regionId: '111-r1',
      language: 'es',
      text: 'Hola',
      upvotes: 5,
      authorId: 'author-b',
      authorName: 'author-b',
    }),
  ],
};

const post333: FixturePost = {
  illustId: '333',
  pageCount: 3,
  marker: FIXTURE_MARKER,
  post: {
    title: 'Fixture three pages',
    artistName: 'Fixture artist B',
    artistId: '12',
    r18: false,
  },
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
    candidate({
      id: '333-c-r1-en',
      regionId: '333-r1',
      language: 'en',
      text: 'Good morning, the weather is nice today',
      upvotes: 7,
      authorId: 'author-a',
      authorName: 'author-a',
    }),
    candidate({
      id: '333-c-r1-pt',
      regionId: '333-r1',
      language: 'pt',
      text: 'Bom dia, o tempo está bom hoje',
      upvotes: 4,
      authorId: 'author-c',
      authorName: 'author-c',
    }),
    candidate({
      id: '333-c-r1-en-b',
      regionId: '333-r1',
      language: 'en',
      text: 'Morning, nice weather today',
      upvotes: 2,
      authorId: 'author-d',
      authorName: 'author-d',
    }),
    candidate({
      id: '333-c-r1-en-c',
      regionId: '333-r1',
      language: 'en',
      text: 'Good morning',
      upvotes: 1,
      authorId: 'author-e',
      authorName: 'author-e',
    }),
    candidate({
      id: '333-c-r2-en-b',
      regionId: '333-r2',
      language: 'en',
      text: 'Goodbye',
      upvotes: 6,
      authorId: 'author-b',
      authorName: 'author-b',
    }),
    candidate({
      id: '333-c-r2-en-a',
      regionId: '333-r2',
      language: 'en',
      text: 'Farewell',
      upvotes: 6,
      authorId: 'author-a',
      authorName: 'author-a',
    }),
    candidate({
      id: '333-c-r3-pt',
      regionId: '333-r3',
      language: 'pt',
      text: 'Obrigado',
      upvotes: 3,
      authorId: 'author-c',
      authorName: 'author-c',
    }),
  ],
};

// Placeholder text and boxes. They will not line up with the real artwork.
const post127177883: FixturePost = {
  illustId: '127177883',
  pageCount: 2,
  marker: FIXTURE_MARKER,
  post: {
    title: 'Fixture placeholder',
    artistName: 'Fixture artist C',
    artistId: '42',
    r18: true,
  },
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
    candidate({
      id: '127177883-c-r1-en',
      regionId: '127177883-r1',
      language: 'en',
      text: '[placeholder] Page 1',
      upvotes: 5,
      authorId: 'author-mock',
      authorName: 'author-mock',
    }),
    candidate({
      id: '127177883-c-r1-es',
      regionId: '127177883-r1',
      language: 'es',
      text: '[placeholder] Página 1',
      upvotes: 4,
      authorId: 'author-mock',
      authorName: 'author-mock',
    }),
    candidate({
      id: '127177883-c-r2-en',
      regionId: '127177883-r2',
      language: 'en',
      text: '[placeholder] Page 2',
      upvotes: 5,
      authorId: 'author-mock',
      authorName: 'author-mock',
    }),
    candidate({
      id: '127177883-c-r2-pt',
      regionId: '127177883-r2',
      language: 'pt',
      text: '[placeholder] Página 2',
      upvotes: 4,
      authorId: 'author-mock',
      authorName: 'author-mock',
    }),
  ],
};

function extraBrowsePost(index: number): FixturePost {
  const illustId = String(1000 + index);
  const regionId = `${illustId}-r1`;
  return {
    illustId,
    pageCount: 1,
    marker: FIXTURE_MARKER,
    post: {
      title: `Fixture browse ${index + 1}`,
      artistName: 'Fixture artist D',
      artistId: '77',
      r18: false,
    },
    regions: [
      {
        id: regionId,
        illustId,
        pageIndex: 0,
        box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
        original: 'テスト',
      },
    ],
    candidates: [
      candidate({
        id: `${illustId}-c-en`,
        regionId,
        language: 'en',
        text: `Browse ${index + 1}`,
        upvotes: 1,
        authorId: 'author-a',
        authorName: 'author-a',
      }),
    ],
  };
}

const extraBrowsePosts = Array.from({ length: 18 }, (_, index) =>
  extraBrowsePost(index),
);

export const fixturePosts: FixturePost[] = [
  post111,
  post333,
  post127177883,
  ...extraBrowsePosts,
];
