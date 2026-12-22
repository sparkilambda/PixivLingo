import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { AuthClient } from './auth';
import { replyToMessage } from './runtime-messages';

describe('replyToMessage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubEnv('WXT_USE_MOCK', 'true');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('rejects getProfile and restrictUser from a content script', async () => {
    const auth = new AuthClient();
    const sender = {
      tab: { id: 1 },
      url: 'https://www.pixiv.net/en/artworks/111',
    };

    await expect(
      replyToMessage(auth, { type: 'getProfile', userId: 'you' }, sender),
    ).resolves.toBeUndefined();
    await expect(
      replyToMessage(
        auth,
        { type: 'restrictUser', userId: 'user-1', kind: 'ban' },
        sender,
      ),
    ).resolves.toBeUndefined();
    await expect(
      replyToMessage(
        auth,
        { type: 'setDisplayName', displayName: 'Reader' },
        sender,
      ),
    ).resolves.toBeUndefined();
  });

  it('serves getProfile to an extension page', async () => {
    const auth = new AuthClient();
    const sender = {
      tab: { id: 3 },
      url: `${browser.runtime.getURL('')}profile.html?user=you`,
    };

    await expect(
      replyToMessage(auth, { type: 'getProfile', userId: 'you' }, sender),
    ).resolves.toEqual({
      ok: true,
      value: {
        id: 'you',
        username: 'you',
        displayName: null,
        role: 'user',
        joinedAt: null,
        counts: { regions: 0, translations: 0 },
        restriction: null,
        activity: [],
      },
    });
  });

  it('opens the profile page for an openProfile message', async () => {
    const auth = new AuthClient();
    const create = vi.spyOn(browser.tabs, 'create');

    await replyToMessage(
      auth,
      { type: 'openProfile', userId: 'user-1' },
      {
        tab: { id: 2 },
        url: 'https://www.pixiv.net/en/artworks/111',
      },
    );

    expect(create).toHaveBeenCalledWith({
      url: `${browser.runtime.getURL('')}profile.html?user=user-1`,
    });
  });
});
