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
const MASTER_P2 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p2_master1200.jpg';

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

  it('reads the illust id from a login-only hashed filename', () => {
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/img-master/img/2026/03/01/07/35/25/141762848-757d4d64b92a41c496c04aa34ae56855_p0_master1200.jpg',
      ),
    ).toEqual({ illustId: '141762848', pageIndex: 0 });
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/img-original/img/2026/03/01/07/35/25/141762848-757d4d64b92a41c496c04aa34ae56855_p1.png',
      ),
    ).toEqual({ illustId: '141762848', pageIndex: 1 });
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
    expect(
      parseArtworkImageUrl(
        'https://i.pximg.net/c/250x250_80_a2/img-master/img/2026/03/01/07/35/25/141762848-757d4d64b92a41c496c04aa34ae56855_p0_square1200.jpg',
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

  it('collects a login-only hashed master image', () => {
    const hashed =
      'https://i.pximg.net/img-master/img/2026/12/18/00/00/00/153371298-0123456789abcdef0123456789abcdef_p0_master1200.jpg';
    document.body.innerHTML = `<img src="${hashed}" />`;

    const images = collectArtworkImages(document, '153371298');

    expect(images).toHaveLength(1);
    expect(images[0]?.pageIndex).toBe(0);
    expect(images[0]?.element.getAttribute('src')).toBe(hashed);
  });

  it('prefers the later copy of a page when the manga reader duplicates it', () => {
    document.body.innerHTML = `
      <figure><img id="original-p0" src="${MASTER_P0}" /></figure>
      <div id="reader">
        <img id="reader-p0" src="${MASTER_P0}" />
        <img id="reader-p1" src="${MASTER_P1}" />
        <img id="reader-p2" src="${MASTER_P2}" />
      </div>
    `;

    const images = collectArtworkImages(document, '111');

    expect(images.map((image) => image.pageIndex)).toEqual([0, 1, 2]);
    expect(images[0]?.element).toBe(document.getElementById('reader-p0'));
    expect(images[1]?.element).toBe(document.getElementById('reader-p1'));
    expect(images[2]?.element).toBe(document.getElementById('reader-p2'));
  });
});
