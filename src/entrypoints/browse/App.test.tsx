import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const translatedPage = {
  entries: [
    {
      illustId: '111',
      post: {
        title: 'Fixture morning',
        artistName: 'Fixture artist A',
        r18: false,
      },
      languages: ['en'],
      lastTranslatedAt: '2026-12-20T00:00:00.000Z',
    },
    {
      illustId: '127177883',
      post: {
        title: 'Fixture placeholder',
        artistName: 'Fixture artist C',
        r18: true,
      },
      languages: ['en'],
      lastTranslatedAt: '2026-12-20T00:00:00.000Z',
    },
  ],
  nextCursor: '2026-12-20T00:00:00.000Z|111',
};

function isMessage(
  message: unknown,
  type: string,
): message is { type: string; cursor?: string | null; q?: string } {
  return (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === type
  );
}

function fetchUrl(input: unknown): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.href;
  }
  if (input instanceof Request) {
    return input.url;
  }
  return '';
}

describe('Browse App', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              error: false,
              body: [
                {
                  urls: {
                    regular:
                      'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg',
                    small:
                      'https://i.pximg.net/c/540x540_70/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg',
                  },
                  width: 100,
                  height: 100,
                },
              ],
            }),
        }),
      ),
    );
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the browse page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message) => {
      if (isMessage(message, 'browseTranslated')) {
        if (message.cursor) {
          return Promise.resolve({
            ok: true,
            value: {
              entries: [
                {
                  illustId: '333',
                  post: {
                    title: 'Fixture three pages',
                    artistName: 'Fixture artist B',
                    r18: false,
                  },
                  languages: ['en'],
                  lastTranslatedAt: '2026-12-19T00:00:00.000Z',
                },
              ],
              nextCursor: null,
            },
          });
        }
        return Promise.resolve({ ok: true, value: translatedPage });
      }
      if (isMessage(message, 'browseRequested')) {
        return Promise.resolve({
          ok: true,
          value: {
            entries: [
              {
                illustId: '111',
                post: translatedPage.entries[0]?.post ?? null,
                count: 3,
                hasTranslations: true,
              },
            ],
            nextCursor: null,
          },
        });
      }
      if (isMessage(message, 'browseRecent')) {
        return Promise.resolve({
          ok: true,
          value: { entries: [], nextCursor: null },
        });
      }
      if (isMessage(message, 'browseUntranslated')) {
        return Promise.resolve({
          ok: true,
          value: { entries: [], nextCursor: null },
        });
      }
      return Promise.resolve(undefined);
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('lists translated posts and hides R-18 thumbnails by default', async () => {
    render(<App />);
    expect(
      await screen.findByRole('link', { name: 'Fixture morning' }),
    ).toBeTruthy();
    expect(screen.getByTestId('r18-placeholder')).toBeTruthy();
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
    const fetched = vi
      .mocked(fetch)
      .mock.calls.map((call) => fetchUrl(call[0]));
    expect(fetched.some((url) => url.includes('127177883'))).toBe(false);
  });

  it('loads R-18 thumbnails after the toggle is turned on', async () => {
    render(<App />);
    await screen.findByRole('link', { name: 'Fixture placeholder' });
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Show R-18 thumbnails' }),
    );
    await vi.waitFor(() => {
      const fetched = vi
        .mocked(fetch)
        .mock.calls.map((call) => fetchUrl(call[0]));
      expect(fetched.some((url) => url.includes('127177883'))).toBe(true);
    });
  });

  it('switches tabs, searches, and loads more', async () => {
    render(<App />);
    await screen.findByRole('link', { name: 'Fixture morning' });

    fireEvent.click(screen.getByRole('tab', { name: 'Requested' }));
    expect(
      await screen.findByText('3 requests · has translations'),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Translated' }));
    await screen.findByRole('link', { name: 'Fixture morning' });
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'Fixture' },
    });
    await vi.waitFor(() => {
      expect(browser.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'browseTranslated',
          q: 'Fixture',
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(
      await screen.findByRole('link', { name: 'Fixture three pages' }),
    ).toBeTruthy();
  });
});
