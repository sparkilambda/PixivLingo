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
    await expect(
      replyToMessage(auth, { type: 'listReports' }, sender),
    ).resolves.toBeUndefined();
    await expect(
      replyToMessage(
        auth,
        { type: 'resolveReport', reportId: 'report-1', action: 'dismiss' },
        sender,
      ),
    ).resolves.toBeUndefined();
    await expect(
      replyToMessage(auth, { type: 'listModerationLog' }, sender),
    ).resolves.toBeUndefined();
  });

  it('accepts createReport from a content script', async () => {
    const auth = new AuthClient();
    const sender = {
      tab: { id: 1 },
      url: 'https://www.pixiv.net/en/artworks/111',
    };

    const created = await replyToMessage(
      auth,
      {
        type: 'createReport',
        draft: {
          kind: 'translation',
          candidateId: '111-c-en',
          reason: 'wrong',
        },
      },
      sender,
    );
    expect(created).toMatchObject({ ok: true });
    if (
      typeof created === 'object' &&
      created !== null &&
      'ok' in created &&
      created.ok === true &&
      'value' in created &&
      typeof created.value === 'object' &&
      created.value !== null &&
      'id' in created.value &&
      typeof created.value.id === 'string'
    ) {
      expect(created.value.id.length).toBeGreaterThan(0);
    } else {
      throw new Error('expected a created report');
    }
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
        counts: { regions: 0, translations: 0, followers: 0, following: 0 },
        achievements: [],
        tags: [],
        viewerFollows: null,
        restriction: null,
        bio: null,
        links: [],
        visibility: 'private',
        hideActivity: false,
        activityHidden: false,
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
