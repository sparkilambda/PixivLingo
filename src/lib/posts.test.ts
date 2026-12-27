import { describe, expect, it } from 'vitest';
import { POST_ARTIST_MAX, POST_TITLE_MAX, parsePostMeta } from './posts';

describe('parsePostMeta', () => {
  it('trims the title and artist name', () => {
    expect(
      parsePostMeta({
        title: '  Morning  ',
        artistName: '  Artist  ',
        artistId: '99',
        r18: false,
      }),
    ).toEqual({
      title: 'Morning',
      artistName: 'Artist',
      artistId: '99',
      r18: false,
    });
  });

  it('accepts an R-18 post', () => {
    expect(
      parsePostMeta({
        title: 'Night',
        artistName: 'Artist',
        r18: true,
      }),
    ).toEqual({
      title: 'Night',
      artistName: 'Artist',
      artistId: null,
      r18: true,
    });
  });

  it('rejects empty or over-long fields', () => {
    expect(
      parsePostMeta({ title: '   ', artistName: 'Artist', r18: false }),
    ).toBeNull();
    expect(
      parsePostMeta({
        title: 'a'.repeat(POST_TITLE_MAX + 1),
        artistName: 'Artist',
        r18: false,
      }),
    ).toBeNull();
    expect(
      parsePostMeta({
        title: 'Title',
        artistName: 'a'.repeat(POST_ARTIST_MAX + 1),
        r18: false,
      }),
    ).toBeNull();
  });

  it('rejects a missing r18 flag or a non-object', () => {
    expect(parsePostMeta({ title: 'Title', artistName: 'Artist' })).toBeNull();
    expect(
      parsePostMeta({
        title: 'Title',
        artistName: 'Artist',
        artistId: 'abc',
        r18: false,
      }),
    ).toBeNull();
    expect(parsePostMeta(null)).toBeNull();
    expect(parsePostMeta('Title')).toBeNull();
  });
});
