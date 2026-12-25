import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { languagesItem, modeItem } from '../lib/storage';
import { startContent } from './index';
import { ILLUST_ATTRIBUTE, PAGES_ATTRIBUTE } from './markers';
import { MODE_ATTRIBUTE } from './mode';
import { OVERLAY_Z_INDEX } from './overlay/mount';

const MASTER_P0 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg';

function setUrl(url: string): void {
  window.happyDOM.setURL(url);
}

describe('content script mode marker', () => {
  let ctx: ContentScriptContext;

  beforeEach(() => {
    fakeBrowser.reset();
    document.documentElement.removeAttribute(MODE_ATTRIBUTE);
    ctx = new ContentScriptContext('content');
  });

  afterEach(() => {
    ctx.notifyInvalidated();
    document.documentElement.removeAttribute(MODE_ATTRIBUTE);
    document.documentElement.removeAttribute(ILLUST_ATTRIBUTE);
    document.documentElement.removeAttribute(PAGES_ATTRIBUTE);
    document.body.replaceChildren();
    setUrl('http://localhost:3000/');
    vi.restoreAllMocks();
  });

  it('does not edit the DOM or message the background when Disabled', async () => {
    await modeItem.setValue('disabled');
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    const before = document.documentElement.getAttributeNames();

    await startContent(ctx);

    expect(document.documentElement.getAttributeNames()).toEqual(before);
    expect(document.documentElement.hasAttribute(MODE_ATTRIBUTE)).toBe(false);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('sets the marker when storage changes to Study', async () => {
    await startContent(ctx);

    await modeItem.setValue('study');

    await vi.waitFor(() => {
      expect(document.documentElement.getAttribute(MODE_ATTRIBUTE)).toBe(
        'study',
      );
    });
  });

  it('removes the marker when switching back to Disabled', async () => {
    await modeItem.setValue('translation');
    await startContent(ctx);
    expect(document.documentElement.getAttribute(MODE_ATTRIBUTE)).toBe(
      'translation',
    );

    await modeItem.setValue('disabled');

    await vi.waitFor(() => {
      expect(document.documentElement.hasAttribute(MODE_ATTRIBUTE)).toBe(false);
    });
  });

  it('removes the marker when the content script is invalidated', async () => {
    await modeItem.setValue('study');
    await startContent(ctx);
    expect(document.documentElement.getAttribute(MODE_ATTRIBUTE)).toBe('study');

    ctx.notifyInvalidated();

    expect(document.documentElement.hasAttribute(MODE_ATTRIBUTE)).toBe(false);
  });
});

describe('content script artwork markers', () => {
  let ctx: ContentScriptContext;

  beforeEach(() => {
    fakeBrowser.reset();
    document.documentElement.removeAttribute(MODE_ATTRIBUTE);
    document.documentElement.removeAttribute(ILLUST_ATTRIBUTE);
    document.documentElement.removeAttribute(PAGES_ATTRIBUTE);
    document.body.replaceChildren();
    setUrl('https://www.pixiv.net/en/artworks/111');
    const image = document.createElement('img');
    image.src = MASTER_P0;
    document.body.append(image);
    ctx = new ContentScriptContext('content');
  });

  afterEach(() => {
    ctx.notifyInvalidated();
    document.documentElement.removeAttribute(MODE_ATTRIBUTE);
    document.documentElement.removeAttribute(ILLUST_ATTRIBUTE);
    document.documentElement.removeAttribute(PAGES_ATTRIBUTE);
    document.body.replaceChildren();
    setUrl('http://localhost:3000/');
    vi.restoreAllMocks();
  });

  it('leaves no artwork markers after navigation when Disabled', async () => {
    await modeItem.setValue('disabled');
    await startContent(ctx);

    history.pushState({}, '', '/en/users/1');
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(document.documentElement.hasAttribute(ILLUST_ATTRIBUTE)).toBe(false);
    expect(document.documentElement.hasAttribute(PAGES_ATTRIBUTE)).toBe(false);
    expect(document.documentElement.hasAttribute(MODE_ATTRIBUTE)).toBe(false);
  });

  it('marks the artwork id and page count in Study', async () => {
    await modeItem.setValue('study');
    await startContent(ctx);

    expect(document.documentElement.getAttribute(ILLUST_ATTRIBUTE)).toBe('111');
    expect(document.documentElement.getAttribute(PAGES_ATTRIBUTE)).toBe('1');
  });

  it('keeps the overlay host above a fixed page layer', async () => {
    await modeItem.setValue('translation');
    await startContent(ctx);

    const host = await vi.waitFor(() => {
      const node = document.querySelector('pixiv-lingo-overlay');
      expect(node).toBeTruthy();
      return node;
    });
    if (!(host instanceof HTMLElement)) {
      throw new Error('missing overlay host');
    }

    expect(getComputedStyle(host).zIndex).toBe(String(OVERLAY_Z_INDEX));
    expect(getComputedStyle(host).position).toBe('relative');
  });

  it('keeps the next artwork regions after a late response from the previous one', async () => {
    await modeItem.setValue('translation');
    let releaseFirst: ((value: unknown) => void) | undefined;
    const firstRegions = new Promise<unknown>((resolve) => {
      releaseFirst = resolve;
    });
    // The Promise overload is the one the content script awaits.
    vi.spyOn(browser.runtime, 'sendMessage').mockImplementation(
      // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
      (message: unknown) => {
        if (
          typeof message !== 'object' ||
          message === null ||
          !('type' in message)
        ) {
          return undefined;
        }
        if (message.type === 'getRegions' && 'illustId' in message) {
          if (message.illustId === '111') {
            return firstRegions;
          }
          if (message.illustId === '222') {
            return {
              ok: true,
              value: [
                {
                  id: '222-r1',
                  illustId: '222',
                  pageIndex: 0,
                  box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
                  original: '次',
                },
              ],
            };
          }
        }
        return { ok: true, value: [] };
      },
    );

    await startContent(ctx);

    setUrl('https://www.pixiv.net/en/artworks/222');
    const nextImage = document.createElement('img');
    nextImage.src =
      'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/222_p0_master1200.jpg';
    document.body.replaceChildren(nextImage);
    history.pushState({}, '', '/en/artworks/222');
    window.dispatchEvent(new PopStateEvent('popstate'));

    await vi.waitFor(() => {
      expect(document.documentElement.getAttribute(ILLUST_ATTRIBUTE)).toBe(
        '222',
      );
    });

    releaseFirst?.({
      ok: true,
      value: [
        {
          id: '111-r1',
          illustId: '111',
          pageIndex: 0,
          box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
          original: '前',
        },
      ],
    });

    await vi.waitFor(() => {
      const overlay = document.querySelector('pixiv-lingo-overlay');
      expect(
        overlay?.shadowRoot?.querySelector('[data-region-id="222-r1"]'),
      ).toBeTruthy();
    });
    const overlay = document.querySelector('pixiv-lingo-overlay');
    expect(
      overlay?.shadowRoot?.querySelector('[data-region-id="111-r1"]'),
    ).toBeNull();
  });

  it('retries translations after a failed read instead of caching an empty list', async () => {
    await modeItem.setValue('translation');
    let translationCalls = 0;
    vi.spyOn(browser.runtime, 'sendMessage').mockImplementation(
      (message: unknown) => {
        if (
          typeof message !== 'object' ||
          message === null ||
          !('type' in message)
        ) {
          return undefined;
        }
        if (message.type === 'getRegions') {
          return {
            ok: true,
            value: [
              {
                id: '111-r1',
                illustId: '111',
                pageIndex: 0,
                box: { x: 0.08, y: 0.12, width: 0.42, height: 0.1 },
                original: 'こんにちは',
              },
            ],
          };
        }
        if (message.type === 'getTranslations') {
          translationCalls += 1;
          if (translationCalls === 1) {
            return { ok: false, error: 'unavailable' };
          }
          return {
            ok: true,
            value: [
              {
                id: '111-c-en',
                regionId: '111-r1',
                language: 'en',
                text: 'Hello there',
                upvotes: 1,
                downvotes: 0,
                score: 0.2,
                authorId: 'author-a',
                authorName: 'author-a',
              },
            ],
          };
        }
        return { ok: true, value: [] };
      },
    );

    await startContent(ctx);

    const region = await vi.waitFor(() => {
      const node = document
        .querySelector('pixiv-lingo-overlay')
        ?.shadowRoot?.querySelector('[data-region-id="111-r1"]');
      expect(node).toBeTruthy();
      return node;
    });
    if (!(region instanceof HTMLElement)) {
      throw new Error('missing region');
    }

    region.focus();
    await vi.waitFor(() => {
      expect(translationCalls).toBe(1);
    });

    const again = await vi.waitFor(() => {
      const node = document
        .querySelector('pixiv-lingo-overlay')
        ?.shadowRoot?.querySelector('[data-region-id="111-r1"]');
      expect(node).toBeTruthy();
      return node;
    });
    if (!(again instanceof HTMLElement)) {
      throw new Error('missing region');
    }
    again.blur();
    again.focus();
    await vi.waitFor(() => {
      expect(translationCalls).toBe(2);
    });
  });

  it('shows a hover preview without fetching translations', async () => {
    await modeItem.setValue('translation');
    let translationCalls = 0;
    vi.spyOn(browser.runtime, 'sendMessage').mockImplementation(
      (message: unknown) => {
        if (
          typeof message !== 'object' ||
          message === null ||
          !('type' in message)
        ) {
          return undefined;
        }
        if (message.type === 'getRegions') {
          return {
            ok: true,
            value: [
              {
                id: '111-r1',
                illustId: '111',
                pageIndex: 0,
                box: { x: 0.08, y: 0.12, width: 0.42, height: 0.1 },
                original: 'こんにちは',
                previews: [{ id: '111-c-en', language: 'en', text: 'Hello' }],
              },
            ],
          };
        }
        if (message.type === 'getTranslations') {
          translationCalls += 1;
          return {
            ok: true,
            value: [
              {
                id: '111-c-en',
                regionId: '111-r1',
                language: 'en',
                text: 'Hello',
                upvotes: 1,
                downvotes: 0,
                score: 0.2,
                authorId: 'author-a',
                authorName: 'author-a',
              },
            ],
          };
        }
        return { ok: true, value: [] };
      },
    );

    await startContent(ctx);

    const region = await vi.waitFor(() => {
      const node = document
        .querySelector('pixiv-lingo-overlay')
        ?.shadowRoot?.querySelector('[data-region-id="111-r1"]');
      expect(node).toBeTruthy();
      return node;
    });
    if (!(region instanceof HTMLElement)) {
      throw new Error('missing region');
    }

    region.focus();
    await vi.waitFor(() => {
      expect(
        document
          .querySelector('pixiv-lingo-overlay')
          ?.shadowRoot?.querySelector('[role="tooltip"]')?.textContent,
      ).toContain('Hello');
    });
    expect(translationCalls).toBe(0);

    region.click();
    await vi.waitFor(() => {
      expect(translationCalls).toBe(1);
    });
  });

  it('reloads regions when the language list changes', async () => {
    await modeItem.setValue('translation');
    const regionCalls: unknown[] = [];
    vi.spyOn(browser.runtime, 'sendMessage').mockImplementation(
      (message: unknown) => {
        if (
          typeof message !== 'object' ||
          message === null ||
          !('type' in message)
        ) {
          return undefined;
        }
        if (message.type === 'getRegions') {
          regionCalls.push(message);
          return {
            ok: true,
            value: [
              {
                id: '111-r1',
                illustId: '111',
                pageIndex: 0,
                box: { x: 0.08, y: 0.12, width: 0.42, height: 0.1 },
                original: 'こんにちは',
                previews: [],
              },
            ],
          };
        }
        return { ok: true, value: [] };
      },
    );

    await startContent(ctx);
    await vi.waitFor(() => {
      expect(regionCalls.length).toBeGreaterThan(0);
    });

    await languagesItem.setValue(['pt', 'en']);
    await vi.waitFor(() => {
      expect(regionCalls.at(-1)).toEqual(
        expect.objectContaining({
          type: 'getRegions',
          illustId: '111',
          languages: ['pt', 'en'],
        }),
      );
    });
  });

  it('clears artwork markers when switching to Disabled', async () => {
    await modeItem.setValue('translation');
    await startContent(ctx);
    expect(document.documentElement.getAttribute(ILLUST_ATTRIBUTE)).toBe('111');

    await modeItem.setValue('disabled');

    await vi.waitFor(() => {
      expect(document.documentElement.hasAttribute(ILLUST_ATTRIBUTE)).toBe(
        false,
      );
      expect(document.documentElement.hasAttribute(PAGES_ATTRIBUTE)).toBe(
        false,
      );
    });
  });
});
