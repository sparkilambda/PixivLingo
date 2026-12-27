import { afterEach, describe, expect, it } from 'vitest';
import {
  artworkLikeButtonFor,
  artworkLikeSlot,
  artworkLikeTarget,
  artworkViewerBox,
  clearArtworkLikeCache,
  collectArtworkImages,
  findArtworkLikeButton,
  findArtworkThumbnails,
  parseArtworkImageUrl,
  parseArtworkUrl,
  thumbnailTagSlot,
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

describe('artworkViewerBox', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('uses the nearest ancestor wider than the artwork image', () => {
    document.body.innerHTML = `
      <div id="viewer">
        <img id="page" src="${MASTER_P0}" />
      </div>
    `;
    const viewer = document.getElementById('viewer');
    const image = document.getElementById('page');
    if (
      !(viewer instanceof HTMLElement) ||
      !(image instanceof HTMLImageElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    viewer.getBoundingClientRect = () => ({
      x: 100,
      y: 40,
      width: 700,
      height: 500,
      top: 40,
      left: 100,
      bottom: 540,
      right: 800,
      toJSON: () => ({}),
    });
    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });

    expect(artworkViewerBox(image)).toEqual({
      x: 100,
      y: 40,
      width: 700,
      height: 500,
    });
  });

  it('falls back to the image box when no ancestor is wider', () => {
    document.body.innerHTML = `<img id="page" src="${MASTER_P0}" />`;
    const image = document.getElementById('page');
    if (!(image instanceof HTMLImageElement)) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 16,
      y: 24,
      width: 400,
      height: 300,
      top: 24,
      left: 16,
      bottom: 324,
      right: 416,
      toJSON: () => ({}),
    });
    document.body.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      width: 400,
      height: 800,
      top: 0,
      left: 0,
      bottom: 800,
      right: 400,
      toJSON: () => ({}),
    });

    expect(artworkViewerBox(image)).toEqual({
      x: 16,
      y: 24,
      width: 400,
      height: 300,
    });
  });
});

describe('findArtworkLikeButton', () => {
  afterEach(() => {
    clearArtworkLikeCache();
    document.body.replaceChildren();
  });

  it('picks the compact Like control under the last artwork page', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <button id="show-all">Show all</button>
      <button id="like">Like</button>
    `;
    const image = document.getElementById('page');
    const showAll = document.getElementById('show-all');
    const like = document.getElementById('like');
    if (
      !(image instanceof HTMLImageElement) ||
      !(showAll instanceof HTMLButtonElement) ||
      !(like instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });
    showAll.getBoundingClientRect = () => ({
      x: 360,
      y: 480,
      width: 180,
      height: 40,
      top: 480,
      left: 360,
      bottom: 520,
      right: 540,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 556,
      width: 44,
      height: 32,
      top: 556,
      left: 634,
      bottom: 588,
      right: 678,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: 40,
        width: 700,
        height: 500,
      }),
    ).toBe(like);
  });

  it('uses Like, the leftmost control in the artwork action group', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <button id="like">Like</button>
      <button id="bookmark"></button>
      <button id="share"></button>
      <button id="more"></button>
    `;
    const image = document.getElementById('page');
    const like = document.getElementById('like');
    const bookmark = document.getElementById('bookmark');
    const share = document.getElementById('share');
    const more = document.getElementById('more');
    if (
      !(image instanceof HTMLImageElement) ||
      !(like instanceof HTMLButtonElement) ||
      !(bookmark instanceof HTMLButtonElement) ||
      !(share instanceof HTMLButtonElement) ||
      !(more instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 556,
      width: 44,
      height: 32,
      top: 556,
      left: 634,
      bottom: 588,
      right: 678,
      toJSON: () => ({}),
    });
    bookmark.getBoundingClientRect = () => ({
      x: 697,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 697,
      bottom: 588,
      right: 729,
      toJSON: () => ({}),
    });
    share.getBoundingClientRect = () => ({
      x: 742,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 742,
      bottom: 588,
      right: 774,
      toJSON: () => ({}),
    });
    more.getBoundingClientRect = () => ({
      x: 784,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 784,
      bottom: 588,
      right: 816,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: 40,
        width: 700,
        height: 500,
      }),
    ).toBe(like);
  });

  it('ignores a compact control that sits apart from the action group', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <button id="other">Other</button>
      <button id="like">Like</button>
      <button id="bookmark"></button>
      <button id="share"></button>
      <button id="more"></button>
    `;
    const image = document.getElementById('page');
    const other = document.getElementById('other');
    const like = document.getElementById('like');
    const bookmark = document.getElementById('bookmark');
    const share = document.getElementById('share');
    const more = document.getElementById('more');
    if (
      !(image instanceof HTMLImageElement) ||
      !(other instanceof HTMLButtonElement) ||
      !(like instanceof HTMLButtonElement) ||
      !(bookmark instanceof HTMLButtonElement) ||
      !(share instanceof HTMLButtonElement) ||
      !(more instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });
    other.getBoundingClientRect = () => ({
      x: 120,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 120,
      bottom: 588,
      right: 152,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 556,
      width: 44,
      height: 32,
      top: 556,
      left: 634,
      bottom: 588,
      right: 678,
      toJSON: () => ({}),
    });
    bookmark.getBoundingClientRect = () => ({
      x: 697,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 697,
      bottom: 588,
      right: 729,
      toJSON: () => ({}),
    });
    share.getBoundingClientRect = () => ({
      x: 742,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 742,
      bottom: 588,
      right: 774,
      toJSON: () => ({}),
    });
    more.getBoundingClientRect = () => ({
      x: 784,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 784,
      bottom: 588,
      right: 816,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: 40,
        width: 700,
        height: 500,
      }),
    ).toBe(like);
  });

  it('finds Like when the bar is stuck over the last page', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <button id="like">Like</button>
      <button id="bookmark"></button>
      <button id="share"></button>
      <button id="more"></button>
    `;
    const image = document.getElementById('page');
    const like = document.getElementById('like');
    const bookmark = document.getElementById('bookmark');
    const share = document.getElementById('share');
    const more = document.getElementById('more');
    if (
      !(image instanceof HTMLImageElement) ||
      !(like instanceof HTMLButtonElement) ||
      !(bookmark instanceof HTMLButtonElement) ||
      !(share instanceof HTMLButtonElement) ||
      !(more instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 700,
      top: 40,
      left: 240,
      bottom: 740,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 680,
      width: 44,
      height: 32,
      top: 680,
      left: 634,
      bottom: 712,
      right: 678,
      toJSON: () => ({}),
    });
    bookmark.getBoundingClientRect = () => ({
      x: 697,
      y: 680,
      width: 32,
      height: 32,
      top: 680,
      left: 697,
      bottom: 712,
      right: 729,
      toJSON: () => ({}),
    });
    share.getBoundingClientRect = () => ({
      x: 742,
      y: 680,
      width: 32,
      height: 32,
      top: 680,
      left: 742,
      bottom: 712,
      right: 774,
      toJSON: () => ({}),
    });
    more.getBoundingClientRect = () => ({
      x: 784,
      y: 680,
      width: 32,
      height: 32,
      top: 680,
      left: 784,
      bottom: 712,
      right: 816,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: 40,
        width: 700,
        height: 700,
      }),
    ).toBe(like);
  });

  it('finds Like when the sticky bar sits far below the scrolled image', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <div id="sticky" style="position: sticky">
        <button id="like">Like</button>
        <button id="bookmark"></button>
        <button id="share"></button>
        <button id="more"></button>
      </div>
    `;
    const image = document.getElementById('page');
    const like = document.getElementById('like');
    const bookmark = document.getElementById('bookmark');
    const share = document.getElementById('share');
    const more = document.getElementById('more');
    if (
      !(image instanceof HTMLImageElement) ||
      !(like instanceof HTMLButtonElement) ||
      !(bookmark instanceof HTMLButtonElement) ||
      !(share instanceof HTMLButtonElement) ||
      !(more instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: -200,
      width: 420,
      height: 500,
      top: -200,
      left: 240,
      bottom: 300,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 680,
      width: 44,
      height: 32,
      top: 680,
      left: 634,
      bottom: 712,
      right: 678,
      toJSON: () => ({}),
    });
    bookmark.getBoundingClientRect = () => ({
      x: 697,
      y: 680,
      width: 32,
      height: 32,
      top: 680,
      left: 697,
      bottom: 712,
      right: 729,
      toJSON: () => ({}),
    });
    share.getBoundingClientRect = () => ({
      x: 742,
      y: 680,
      width: 32,
      height: 32,
      top: 680,
      left: 742,
      bottom: 712,
      right: 774,
      toJSON: () => ({}),
    });
    more.getBoundingClientRect = () => ({
      x: 784,
      y: 680,
      width: 32,
      height: 32,
      top: 680,
      left: 784,
      bottom: 712,
      right: 816,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: -200,
        width: 700,
        height: 500,
      }),
    ).toBe(like);
  });

  it('ignores a compact control far below the last page when the bar is not sticky', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <button id="like">Like</button>
    `;
    const image = document.getElementById('page');
    const like = document.getElementById('like');
    if (
      !(image instanceof HTMLImageElement) ||
      !(like instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 700,
      width: 44,
      height: 32,
      top: 700,
      left: 634,
      bottom: 732,
      right: 678,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: 40,
        width: 700,
        height: 500,
      }),
    ).toBeNull();
  });

  it('keeps the same Like node after the image scrolls away from the bar', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <section id="bar">
        <button id="like">Like</button>
      </section>
    `;
    const image = document.getElementById('page');
    const like = document.getElementById('like');
    if (
      !(image instanceof HTMLImageElement) ||
      !(like instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 556,
      width: 44,
      height: 32,
      top: 556,
      left: 634,
      bottom: 588,
      right: 678,
      toJSON: () => ({}),
    });

    const viewer = { x: 100, y: 40, width: 700, height: 500 };
    expect(artworkLikeButtonFor(image, viewer)).toBe(like);

    image.getBoundingClientRect = () => ({
      x: 240,
      y: -200,
      width: 420,
      height: 500,
      top: -200,
      left: 240,
      bottom: 300,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 634,
      y: 680,
      width: 44,
      height: 32,
      top: 680,
      left: 634,
      bottom: 712,
      right: 678,
      toJSON: () => ({}),
    });

    expect(artworkLikeButtonFor(image, viewer)).toBe(like);
  });

  it('finds Like when a bookmark turns the heart into a link', () => {
    document.body.innerHTML = `
      <img id="page" src="${MASTER_P0}" />
      <div id="sticky" style="position: sticky">
        <section id="bar" style="display: flex; flex-direction: row-reverse">
          <div><button id="more"></button></div>
          <div><button id="share"></button></div>
          <div><a id="bookmark" href="/bookmark"></a></div>
          <div><button id="like">Like</button></div>
        </section>
      </div>
    `;
    const image = document.getElementById('page');
    const like = document.getElementById('like');
    const bookmark = document.getElementById('bookmark');
    const share = document.getElementById('share');
    const more = document.getElementById('more');
    if (
      !(image instanceof HTMLImageElement) ||
      !(like instanceof HTMLButtonElement) ||
      !(bookmark instanceof HTMLAnchorElement) ||
      !(share instanceof HTMLButtonElement) ||
      !(more instanceof HTMLButtonElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    image.getBoundingClientRect = () => ({
      x: 240,
      y: 40,
      width: 420,
      height: 500,
      top: 40,
      left: 240,
      bottom: 540,
      right: 660,
      toJSON: () => ({}),
    });
    like.getBoundingClientRect = () => ({
      x: 581,
      y: 556,
      width: 44,
      height: 32,
      top: 556,
      left: 581,
      bottom: 588,
      right: 625,
      toJSON: () => ({}),
    });
    bookmark.getBoundingClientRect = () => ({
      x: 645,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 645,
      bottom: 588,
      right: 677,
      toJSON: () => ({}),
    });
    share.getBoundingClientRect = () => ({
      x: 690,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 690,
      bottom: 588,
      right: 722,
      toJSON: () => ({}),
    });
    more.getBoundingClientRect = () => ({
      x: 732,
      y: 556,
      width: 32,
      height: 32,
      top: 556,
      left: 732,
      bottom: 588,
      right: 764,
      toJSON: () => ({}),
    });

    expect(
      findArtworkLikeButton(image, {
        x: 100,
        y: 40,
        width: 700,
        height: 500,
      }),
    ).toBe(like);
  });
});

describe('artworkLikeSlot', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('anchors on the Like wrapper inside the bar section', () => {
    document.body.innerHTML = `
      <section id="bar">
        <div id="like-wrap">
          <button id="like">Like</button>
        </div>
      </section>
    `;
    const like = document.getElementById('like');
    const wrap = document.getElementById('like-wrap');
    const bar = document.getElementById('bar');
    if (
      !(like instanceof HTMLButtonElement) ||
      !(wrap instanceof HTMLElement) ||
      !(bar instanceof HTMLElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    expect(artworkLikeSlot(like)).toEqual({
      bar,
      anchor: wrap,
      reverse: false,
    });
  });

  it('marks a row-reverse bar so the host can sit visually left of Like', () => {
    document.body.innerHTML = `
      <section id="bar" style="display: flex; flex-direction: row-reverse">
        <div id="like-wrap">
          <button id="like">Like</button>
        </div>
      </section>
    `;
    const like = document.getElementById('like');
    const wrap = document.getElementById('like-wrap');
    const bar = document.getElementById('bar');
    if (
      !(like instanceof HTMLButtonElement) ||
      !(wrap instanceof HTMLElement) ||
      !(bar instanceof HTMLElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    expect(artworkLikeSlot(like)).toEqual({ bar, anchor: wrap, reverse: true });
  });
});

describe('findArtworkThumbnails', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('reads localized artwork links that wrap a Pixiv thumbnail', () => {
    window.happyDOM.setURL('https://www.pixiv.net/en/');
    document.body.innerHTML = `
      <a href="/en/artworks/111">
        <img src="https://i.pximg.net/c/250x250_80_a2/img-master/img/2024/01/15/12/34/56/111_p0_square1200.jpg" />
      </a>
      <a href="https://www.pixiv.net/zh-tw/artworks/333">
        <img src="https://i.pximg.net/c/250x250_80_a2/img-master/img/2024/01/15/12/34/56/333_p0_square1200.jpg" />
      </a>
    `;

    expect(
      findArtworkThumbnails(document, null).map((thumb) => thumb.illustId),
    ).toEqual(['111', '333']);
  });

  it('skips title-only links, the open artwork, and a repeated anchor', () => {
    window.happyDOM.setURL('https://www.pixiv.net/en/artworks/111');
    document.body.innerHTML = `
      <a id="open" href="/en/artworks/111">
        <img src="https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg" />
      </a>
      <a href="/en/artworks/333">Fixture three pages</a>
      <a id="related" href="/en/artworks/333">
        <img src="https://i.pximg.net/c/250x250_80_a2/img-master/img/2024/01/15/12/34/56/333_p0_square1200.jpg" />
      </a>
    `;

    const thumbs = findArtworkThumbnails(document, '111');
    expect(thumbs.map((thumb) => thumb.illustId)).toEqual(['333']);
    const related = document.getElementById('related');
    if (!(related instanceof HTMLAnchorElement) || !thumbs[0]) {
      throw new Error('fixture markup is missing');
    }
    expect(thumbnailTagSlot(related, thumbs[0].img)).toBe(related);
  });
});

describe('artworkLikeTarget', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('uses the bar color when Like has already turned blue', () => {
    document.body.innerHTML = `
      <section id="bar" style="color: rgb(245, 245, 245)">
        <button id="like" style="color: rgb(0, 150, 250)">Like</button>
      </section>
    `;
    const like = document.getElementById('like');
    if (!(like instanceof HTMLButtonElement)) {
      throw new Error('fixture markup is missing');
    }

    expect(artworkLikeTarget(like)).toEqual({
      element: like,
      color: 'rgb(245, 245, 245)',
    });
  });
});
