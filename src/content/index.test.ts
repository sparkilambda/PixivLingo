import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { modeItem } from '../lib/storage';
import { startContent } from './index';
import { MODE_ATTRIBUTE } from './mode';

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
