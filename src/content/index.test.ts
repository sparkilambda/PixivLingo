import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { modeItem, providerSourceItem } from '../lib/storage';
import { startContent } from './index';
import { ILLUST_ATTRIBUTE, PAGES_ATTRIBUTE } from './markers';
import { MODE_ATTRIBUTE } from './mode';

const MASTER_P0 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg';

function setUrl(url: string): void {
  const happyDOM = (
    window as unknown as { happyDOM: { setURL: (next: string) => void } }
  ).happyDOM;
  happyDOM.setURL(url);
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

  it('refetches regions when the provider source changes', async () => {
    const sendMessage = vi
      .spyOn(browser.runtime, 'sendMessage')
      .mockResolvedValue(undefined);
    await modeItem.setValue('translation');
    await startContent(ctx);

    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'getRegions',
        illustId: '111',
      });
    });
    sendMessage.mockClear();

    await providerSourceItem.setValue('remote');

    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'getRegions',
        illustId: '111',
      });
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
