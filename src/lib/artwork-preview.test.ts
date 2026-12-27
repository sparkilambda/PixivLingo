import { describe, expect, it, vi } from 'vitest';
import {
  artworkPagesUrl,
  fetchArtworkPages,
  parseArtworkPages,
} from './artwork-preview';

const page = {
  urls: {
    regular:
      'https://i.pximg.net/img-master/img/2025/02/13/00/53/08/127177883_p0_master1200.jpg',
  },
  width: 1178,
  height: 1984,
};

describe('artwork preview', () => {
  it('builds a pages URL only for a numeric illust id', () => {
    expect(artworkPagesUrl('127177883')).toBe(
      'https://www.pixiv.net/ajax/illust/127177883/pages?lang=en',
    );
    expect(artworkPagesUrl('abc')).toBeNull();
  });

  it('parses a Pixiv pages payload and rejects a foreign image host', () => {
    expect(
      parseArtworkPages({ error: false, body: [page] }, '127177883'),
    ).toEqual([
      {
        imageUrl: page.urls.regular,
        thumbnailUrl: page.urls.regular,
        width: 1178,
        height: 1984,
      },
    ]);
    expect(
      parseArtworkPages(
        {
          error: false,
          body: [
            {
              ...page,
              urls: { regular: 'https://example.com/image.jpg' },
            },
          ],
        },
        '127177883',
      ),
    ).toBeNull();
  });

  it('fetches pages without cookies', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ error: false, body: [page] }),
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchArtworkPages('127177883')).resolves.toEqual([
      {
        imageUrl: page.urls.regular,
        thumbnailUrl: page.urls.regular,
        width: 1178,
        height: 1984,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.pixiv.net/ajax/illust/127177883/pages?lang=en',
      { credentials: 'omit' },
    );
    vi.unstubAllGlobals();
  });

  it('keeps a Pixiv small URL as the thumbnail', () => {
    const small =
      'https://i.pximg.net/c/540x540_70/img-master/img/2025/02/13/00/53/08/127177883_p0_master1200.jpg';
    expect(
      parseArtworkPages(
        {
          error: false,
          body: [{ ...page, urls: { ...page.urls, small } }],
        },
        '127177883',
      ),
    ).toEqual([
      {
        imageUrl: page.urls.regular,
        thumbnailUrl: small,
        width: 1178,
        height: 1984,
      },
    ]);
  });
});
