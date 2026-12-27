import { describe, expect, it } from 'vitest';
import { browseQueryString, parseBrowseTranslatedPage } from './browse';

describe('parseBrowseTranslatedPage', () => {
  it('accepts a page with saved metadata', () => {
    expect(
      parseBrowseTranslatedPage({
        entries: [
          {
            illustId: '111',
            post: {
              title: 'Fixture morning',
              artistName: 'Fixture artist A',
              artistId: '99',
              r18: false,
            },
            languages: ['en'],
            lastTranslatedAt: '2026-12-20T00:00:00.000Z',
          },
        ],
        nextCursor: null,
      }),
    ).toEqual({
      entries: [
        {
          illustId: '111',
          post: {
            title: 'Fixture morning',
            artistName: 'Fixture artist A',
            artistId: '99',
            r18: false,
          },
          languages: ['en'],
          lastTranslatedAt: '2026-12-20T00:00:00.000Z',
        },
      ],
      nextCursor: null,
    });
  });

  it('rejects a page with an unknown language', () => {
    expect(
      parseBrowseTranslatedPage({
        entries: [
          {
            illustId: '111',
            post: null,
            languages: ['xx'],
            lastTranslatedAt: '2026-12-20T00:00:00.000Z',
          },
        ],
        nextCursor: null,
      }),
    ).toBeNull();
  });
});

describe('browseQueryString', () => {
  it('omits empty values', () => {
    expect(browseQueryString({ language: 'en', q: '', cursor: null })).toBe(
      '?language=en',
    );
  });
});
