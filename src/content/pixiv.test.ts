import { afterEach, describe, expect, it } from 'vitest';
import {
  collectArtworkImages,
  parseArtworkImageUrl,
  parseArtworkUrl,
} from './pixiv';

const MASTER_P0 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg';
const MASTER_P1 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p1_master1200.jpg';
const ORIGINAL_P0 =
  'https://i.pximg.net/img-original/img/2024/01/15/12/34/56/111_p0.png';

describe('parseArtworkUrl', () => {
  it('reads the id from an artwork URL without a language prefix', () => {
    expect(parseArtworkUrl('https://www.pixiv.net/artworks/123456')).toBe(
      '123456',
    );
  });

  it('reads the id from an artwork URL with a language prefix', () => {
    expect(parseArtworkUrl('https://www.pixiv.net/en/artworks/123456')).toBe(
      '123456',
    );
    expect(parseArtworkUrl('https://www.pixiv.net/zh-tw/artworks/9')).toBe('9');
  });

  it('ignores query strings and hashes', () => {
    expect(
      parseArtworkUrl('https://www.pixiv.net/en/artworks/123456?mode=medium#1'),
    ).toBe('123456');
  });

  it('rejects a non-numeric id', () => {
    expect(parseArtworkUrl('https://www.pixiv.net/en/artworks/abc')).toBeNull();
    expect(parseArtworkUrl('https://www.pixiv.net/en/artworks/12a')).toBeNull();
  });

  it('rejects user and tag pages', () => {
    expect(parseArtworkUrl('https://www.pixiv.net/en/users/1')).toBeNull();
    expect(
      parseArtworkUrl('https://www.pixiv.net/en/tags/original/artworks'),
    ).toBeNull();
  });

  it('rejects other hosts', () => {
    expect(parseArtworkUrl('https://pixiv.net/en/artworks/123456')).toBeNull();
    expect(
      parseArtworkUrl('https://www.example.com/en/artworks/123456'),
    ).toBeNull();
  });
});

describe('parseArtworkImageUrl', () => {
  it('reads the illust id and page from a master image', () => {
    expect(parseArtworkImageUrl(MASTER_P0)).toEqual({
      illustId: '111',
      pageIndex: 0,
    });
    expect(parseArtworkImageUrl(MASTER_P1)).toEqual({
      illustId: '111',
      pageIndex: 1,
    });
  });

  it('reads the illust id and page from an original image', () => {
    expect(parseArtworkImageUrl(ORIGINAL_P0)).toEqual({
      illustId: '111',
      pageIndex: 0,
    });
  });

  it('treats a missing page suffix as page 0', () => {
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_master1200.jpg',
      ),
    ).toEqual({ illustId: '111', pageIndex: 0 });
  });

  it('rejects thumbnail decoys', () => {
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/c/250x250_80_a2/img-master/img/2024/01/15/12/34/56/111_p0_square1200.jpg',
      ),
    ).toBeNull();
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/c/360x360_70/custom-thumb/img/2024/01/15/12/34/56/111_p0_custom1200.jpg',
      ),
    ).toBeNull();
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/c/540x540_70/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg',
      ),
    ).toBeNull();
  });

  it('rejects avatars', () => {
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/user-profile/img/2024/01/01/00/00/00/99_50.jpg',
      ),
    ).toBeNull();
  });
});

describe('collectArtworkImages', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('keeps one image per page, sorted, and skips decoys', () => {
    document.body.innerHTML = `
      <img src="https://i.pximg.net/user-profile/img/2024/01/01/00/00/00/99_50.jpg" />
      <img src="${MASTER_P1}" />
      <img src="${MASTER_P0}" />
      <img src="https://i.pximg.net/c/250x250_80_a2/img-master/img/2024/01/15/12/34/56/111_p0_square1200.jpg" />
      <img src="https://i.pximg.net/img-master/img/2024/01/15/12/34/56/222_p0_master1200.jpg" />
      <img src="${MASTER_P0}" />
    `;

    const images = collectArtworkImages(document, '111');

    expect(images.map((image) => image.pageIndex)).toEqual([0, 1]);
    expect(images[0]?.element.getAttribute('src')).toBe(MASTER_P0);
    expect(images[1]?.element.getAttribute('src')).toBe(MASTER_P1);
  });
});
