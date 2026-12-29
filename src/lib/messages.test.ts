import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  handleAuthMessage,
  handleMessage,
  isAuthGetSessionRequest,
  isAuthSignInRequest,
  isAuthSignOutRequest,
  isAuthSignUpRequest,
  isCreateReportRequest,
  isExtensionPageOnlyMessage,
  isExtensionPageSender,
  isEditRegionRequest,
  isClearProfileRequest,
  isSetFollowRequest,
  isGetProfileRequest,
  isGetRegionsRequest,
  isListProfileWorksRequest,
  isGetRequestsRequest,
  isGetTranslatedIllustsRequest,
  isGetTranslationsRequest,
  isListModerationLogRequest,
  isListReportsRequest,
  isBrowseRecentRequest,
  isBrowseRequestedRequest,
  isBrowseTranslatedRequest,
  isBrowseUntranslatedRequest,
  isOpenProfileRequest,
  isRateRequest,
  isResolveReportRequest,
  isSetDisplayNameRequest,
  isSetRequestRequest,
  isUpdateProfileRequest,
  isSubmitRequest,
} from './messages';
import { AuthClient } from './auth';
import { isRecord } from './guards';
import { MockProvider } from './provider/mock';
import type { TranslationProvider } from './provider/types';

describe('isGetRegionsRequest', () => {
  it('accepts a getRegions message with an illust id and languages', () => {
    expect(
      isGetRegionsRequest({
        type: 'getRegions',
        illustId: '111',
        languages: ['en'],
      }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isGetRegionsRequest(null)).toBe(false);
    expect(isGetRegionsRequest({ type: 'getTranslations' })).toBe(false);
    expect(isGetRegionsRequest({ type: 'getRegions' })).toBe(false);
    expect(isGetRegionsRequest({ type: 'getRegions', illustId: 111 })).toBe(
      false,
    );
    expect(isGetRegionsRequest({ type: 'getRegions', illustId: '111' })).toBe(
      false,
    );
    expect(
      isGetRegionsRequest({
        type: 'getRegions',
        illustId: '111',
        languages: 'en',
      }),
    ).toBe(false);
    expect(
      isGetRegionsRequest({
        type: 'getRegions',
        illustId: '111',
        languages: [1],
      }),
    ).toBe(false);
  });
});

describe('isGetTranslationsRequest', () => {
  it('accepts a getTranslations message with illust and region ids', () => {
    expect(
      isGetTranslationsRequest({
        type: 'getTranslations',
        illustId: '111',
        regionId: '111-r1',
      }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isGetTranslationsRequest(null)).toBe(false);
    expect(
      isGetTranslationsRequest({ type: 'getTranslations', illustId: '111' }),
    ).toBe(false);
    expect(
      isGetTranslationsRequest({
        type: 'getTranslations',
        illustId: '111',
        regionId: 1,
      }),
    ).toBe(false);
  });
});

describe('isRateRequest', () => {
  it('accepts an up or down vote', () => {
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: 1 }),
    ).toBe(true);
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: -1 }),
    ).toBe(true);
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: null }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isRateRequest(null)).toBe(false);
    expect(isRateRequest({ type: 'rate', candidateId: '111-c-en' })).toBe(
      false,
    );
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: 0 }),
    ).toBe(false);
  });
});

describe('isEditRegionRequest', () => {
  it('accepts an editRegion message with ids and changes', () => {
    expect(
      isEditRegionRequest({
        type: 'editRegion',
        illustId: '111',
        regionId: '111-r1',
        changes: { original: 'こんにちは' },
      }),
    ).toBe(true);
    expect(
      isEditRegionRequest({
        type: 'editRegion',
        illustId: '111',
        regionId: '111-r1',
        changes: { box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 } },
      }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isEditRegionRequest(null)).toBe(false);
    expect(
      isEditRegionRequest({
        type: 'editRegion',
        illustId: '111',
        regionId: '111-r1',
      }),
    ).toBe(false);
    expect(
      isEditRegionRequest({
        type: 'editRegion',
        illustId: '111',
        regionId: '111-r1',
        changes: {},
      }),
    ).toBe(false);
    expect(
      isEditRegionRequest({
        type: 'editRegion',
        illustId: '111',
        regionId: '111-r1',
        changes: { box: { x: 0.9, y: 0.1, width: 0.2, height: 0.1 } },
      }),
    ).toBe(false);
  });
});

describe('auth message guards', () => {
  it('accepts well-formed auth messages', () => {
    expect(
      isAuthSignInRequest({
        type: 'authSignIn',
        username: 'reader',
        password: 'correct horse',
      }),
    ).toBe(true);
    expect(
      isAuthSignUpRequest({
        type: 'authSignUp',
        username: 'reader',
        email: 'reader@example.com',
        password: 'correct horse',
      }),
    ).toBe(true);
    expect(isAuthSignOutRequest({ type: 'authSignOut' })).toBe(true);
    expect(isAuthGetSessionRequest({ type: 'authGetSession' })).toBe(true);
  });

  it('rejects incomplete auth messages', () => {
    expect(
      isAuthSignInRequest({ type: 'authSignIn', username: 'reader' }),
    ).toBe(false);
    expect(
      isAuthSignUpRequest({
        type: 'authSignUp',
        username: 'reader',
        email: 'reader@example.com',
      }),
    ).toBe(false);
    expect(isAuthSignOutRequest({ type: 'signOut' })).toBe(false);
    expect(isAuthGetSessionRequest(null)).toBe(false);
  });
});

describe('profile messages', () => {
  it('accepts getProfile and openProfile messages with a user id', () => {
    expect(isGetProfileRequest({ type: 'getProfile', userId: 'user-1' })).toBe(
      true,
    );
    expect(
      isOpenProfileRequest({ type: 'openProfile', userId: 'user-1' }),
    ).toBe(true);
    expect(isGetProfileRequest({ type: 'getProfile' })).toBe(false);
    expect(
      isUpdateProfileRequest({
        type: 'updateProfile',
        changes: { bio: 'Hello', visibility: 'public' },
      }),
    ).toBe(true);
    expect(
      isListProfileWorksRequest({ type: 'listProfileWorks', userId: 'user-1' }),
    ).toBe(true);
    expect(
      isClearProfileRequest({ type: 'clearProfile', userId: 'user-1' }),
    ).toBe(true);
    expect(
      isSetFollowRequest({
        type: 'setFollow',
        userId: 'user-1',
        follow: true,
      }),
    ).toBe(true);
    expect(
      isSetFollowRequest({
        type: 'setFollow',
        userId: 'user-1',
        follow: 'yes',
      }),
    ).toBe(false);
    expect(isOpenProfileRequest({ type: 'openProfile', userId: '' })).toBe(
      false,
    );
  });

  it('treats getProfile and restrictUser as extension-page messages', () => {
    expect(isExtensionPageOnlyMessage({ type: 'getProfile' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'restrictUser' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'setDisplayName' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'updateProfile' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'listProfileWorks' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'clearProfile' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'setFollow' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'authGetSession' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'openProfile' })).toBe(false);
    expect(isExtensionPageOnlyMessage({ type: 'getRegions' })).toBe(false);
    expect(isExtensionPageOnlyMessage({ type: 'listReports' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'resolveReport' })).toBe(true);
    expect(isExtensionPageOnlyMessage({ type: 'listModerationLog' })).toBe(
      true,
    );
    expect(isExtensionPageOnlyMessage({ type: 'createReport' })).toBe(false);
  });

  it('accepts createReport, listReports, resolveReport, and listModerationLog', () => {
    expect(
      isCreateReportRequest({
        type: 'createReport',
        draft: {
          kind: 'translation',
          candidateId: '111-c-en',
          reason: 'wrong',
        },
      }),
    ).toBe(true);
    expect(
      isCreateReportRequest({
        type: 'createReport',
        draft: { kind: 'region_edit', regionId: '111-r1' },
      }),
    ).toBe(false);
    expect(isListReportsRequest({ type: 'listReports' })).toBe(true);
    expect(
      isResolveReportRequest({
        type: 'resolveReport',
        reportId: 'report-1',
        action: 'dismiss',
      }),
    ).toBe(true);
    expect(
      isResolveReportRequest({
        type: 'resolveReport',
        reportId: 'report-1',
        action: 'nope',
      }),
    ).toBe(false);
    expect(isListModerationLogRequest({ type: 'listModerationLog' })).toBe(
      true,
    );
  });

  it('accepts browse list messages from extension pages', () => {
    expect(isExtensionPageOnlyMessage({ type: 'browseTranslated' })).toBe(true);
    expect(
      isBrowseTranslatedRequest({
        type: 'browseTranslated',
        language: 'en',
        q: 'Fixture',
        following: true,
      }),
    ).toBe(true);
    expect(
      isBrowseTranslatedRequest({
        type: 'browseTranslated',
        following: '1',
      }),
    ).toBe(false);
    expect(
      isBrowseRequestedRequest({ type: 'browseRequested', language: 'en' }),
    ).toBe(true);
    expect(isBrowseRequestedRequest({ type: 'browseRequested' })).toBe(false);
    expect(isBrowseRecentRequest({ type: 'browseRecent' })).toBe(true);
    expect(isBrowseUntranslatedRequest({ type: 'browseUntranslated' })).toBe(
      true,
    );
  });

  it('accepts setDisplayName with a string or null', () => {
    expect(
      isSetDisplayNameRequest({
        type: 'setDisplayName',
        displayName: 'Reader',
      }),
    ).toBe(true);
    expect(
      isSetDisplayNameRequest({ type: 'setDisplayName', displayName: null }),
    ).toBe(true);
    expect(isSetDisplayNameRequest({ type: 'setDisplayName' })).toBe(false);
  });
});

describe('isExtensionPageSender', () => {
  it('accepts an extension page and rejects a content script', () => {
    expect(
      isExtensionPageSender(
        { url: 'chrome-extension://abc/popup.html' },
        'chrome-extension://abc/',
      ),
    ).toBe(true);
    expect(
      isExtensionPageSender(
        {
          tab: { id: 1 },
          url: 'chrome-extension://abc/profile.html?user=you',
        },
        'chrome-extension://abc/',
      ),
    ).toBe(true);
    expect(
      isExtensionPageSender(
        {
          tab: { id: 1 },
          url: 'https://www.pixiv.net/en/artworks/111',
        },
        'chrome-extension://abc/',
      ),
    ).toBe(false);
  });
});

describe('handleAuthMessage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  afterEach(() => {
    fakeBrowser.reset();
  });

  const session = {
    token: 'session-token',
    userId: 'user-1',
    username: 'reader',
    email: 'reader@example.com',
    expiresAt: '2027-01-19T00:00:00.000Z',
    role: 'user' as const,
  };

  it('forwards a sign-in to the auth client and omits the token', async () => {
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            token: session.token,
            user: {
              id: session.userId,
              username: session.username,
              email: session.email,
              role: session.role,
            },
            expiresAt: session.expiresAt,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    expect(
      await handleAuthMessage(auth, {
        type: 'authSignIn',
        username: 'reader',
        password: 'correct horse',
      }),
    ).toEqual({
      ok: true,
      value: {
        userId: 'user-1',
        username: 'reader',
        email: 'reader@example.com',
        expiresAt: '2027-01-19T00:00:00.000Z',
        role: 'user',
      },
    });
  });

  it('omits the token from a session reply', async () => {
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            token: session.token,
            user: {
              id: session.userId,
              username: session.username,
              email: session.email,
              role: session.role,
            },
            expiresAt: session.expiresAt,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    await auth.signIn('reader', 'correct horse');

    expect(await handleAuthMessage(auth, { type: 'authGetSession' })).toEqual({
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'user',
    });
  });

  it('ignores an unknown auth message', async () => {
    const auth = new AuthClient('http://localhost:8787');
    expect(await handleAuthMessage(auth, { type: 'authNope' })).toBeUndefined();
  });
});

const regionDraft = {
  kind: 'region' as const,
  illustId: '111',
  pageIndex: 0,
  box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
  original: 'テスト',
  flags: [] as const,
};

describe('isSubmitRequest', () => {
  it('accepts a region draft and a translation draft', () => {
    expect(isSubmitRequest({ type: 'submit', draft: regionDraft })).toBe(true);
    expect(
      isSubmitRequest({
        type: 'submit',
        draft: {
          kind: 'translation',
          illustId: '111',
          regionId: '111-r1',
          language: 'en',
          text: 'Hello',
          flags: ['duplicate'],
        },
      }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete submit messages', () => {
    expect(isSubmitRequest(null)).toBe(false);
    expect(isSubmitRequest({ type: 'submit' })).toBe(false);
    expect(
      isSubmitRequest({
        type: 'submit',
        draft: { ...regionDraft, flags: ['spam'] },
      }),
    ).toBe(false);
    expect(
      isSubmitRequest({
        type: 'submit',
        draft: { kind: 'region', illustId: '111' },
      }),
    ).toBe(false);
  });
});

describe('handleMessage', () => {
  const provider = new MockProvider();

  it('returns fixture regions for a known artwork', async () => {
    const regions = await handleMessage(provider, {
      type: 'getRegions',
      illustId: '111',
      languages: ['en'],
    });

    expect(regions).toEqual({
      ok: true,
      value: [
        expect.objectContaining({
          id: '111-r1',
          previews: [{ id: '111-c-en', language: 'en', text: 'Hello' }],
        }),
      ],
    });
  });

  it('returns an empty list for an unknown artwork', async () => {
    expect(
      await handleMessage(provider, {
        type: 'getRegions',
        illustId: 'missing',
        languages: ['en'],
      }),
    ).toEqual({ ok: true, value: [] });
  });

  it('returns unavailable when a region read throws', async () => {
    const failing: TranslationProvider = {
      getRegions: () =>
        Promise.resolve({
          ok: false,
          error: 'unavailable',
        }),
      getTranslations: () => Promise.resolve({ ok: true, value: [] }),
      submit: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      rate: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      deleteRegion: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      editRegion: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      deleteCandidate: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      restrictUser: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      getProfile: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      updateProfile: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      listProfileWorks: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      clearProfile: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      setFollow: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      setDisplayName: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      createReport: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      listReports: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      resolveReport: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      listModerationLog: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      getRequests: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      getTranslatedIllusts: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      setRequest: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      browseTranslated: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      browseRequested: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      browseRecent: () => Promise.resolve({ ok: false, error: 'unavailable' }),
      browseUntranslated: () =>
        Promise.resolve({ ok: false, error: 'unavailable' }),
      getKnowledge: () => Promise.resolve({ entries: [] }),
    };

    expect(
      await handleMessage(failing, {
        type: 'getRegions',
        illustId: '111',
        languages: ['en'],
      }),
    ).toEqual({ ok: false, error: 'unavailable' });
  });

  it('returns fixture translations for a known region', async () => {
    const translations = await handleMessage(provider, {
      type: 'getTranslations',
      illustId: '111',
      regionId: '111-r1',
    });

    expect(translations).toEqual({
      ok: true,
      value: [
        expect.objectContaining({ text: 'Hello' }),
        expect.objectContaining({ text: 'Olá' }),
        expect.objectContaining({ text: 'Hola' }),
      ],
    });
  });

  it('returns an empty list for an unknown region', async () => {
    expect(
      await handleMessage(provider, {
        type: 'getTranslations',
        illustId: '111',
        regionId: 'missing',
      }),
    ).toEqual({ ok: true, value: [] });
  });

  it('forwards a vote to the provider', async () => {
    expect(
      await handleMessage(provider, {
        type: 'rate',
        candidateId: '111-c-en',
        value: 1,
      }),
    ).toEqual({ ok: true, value: { counted: true } });
  });

  it('stores a submitted region and returns its id', async () => {
    const mock = new MockProvider();
    const response = await handleMessage(mock, {
      type: 'submit',
      draft: regionDraft,
    });

    if (
      !isRecord(response) ||
      response.ok !== true ||
      !('value' in response) ||
      typeof response.value !== 'object' ||
      response.value === null ||
      !('regionId' in response.value) ||
      typeof response.value.regionId !== 'string'
    ) {
      throw new Error('missing submit value');
    }
    expect(response.value.regionId).toMatch(/^mock-r-/);
  });

  it('returns a submit error for an unknown region', async () => {
    const mock = new MockProvider();
    expect(
      await handleMessage(mock, {
        type: 'submit',
        draft: {
          kind: 'translation',
          illustId: '111',
          regionId: 'missing',
          language: 'en',
          text: 'Nope',
          flags: [],
        },
      }),
    ).toEqual({ ok: false, error: 'not_found' });
  });

  it('ignores an unknown message', async () => {
    expect(await handleMessage(provider, { type: 'ping' })).toBeUndefined();
  });

  it('deletes a mock candidate through the provider', async () => {
    const mock = new MockProvider();
    const submitted = await mock.submit({
      kind: 'translation',
      illustId: '111',
      regionId: '111-r1',
      language: 'en',
      text: 'Hi',
      flags: [],
    });
    if (!submitted.ok) {
      throw new Error(submitted.error);
    }

    expect(
      await handleMessage(mock, {
        type: 'deleteCandidate',
        candidateId: submitted.value.candidateId,
      }),
    ).toEqual({ ok: true });
  });

  it('returns a moderation error for a fixture delete', async () => {
    expect(
      await handleMessage(provider, {
        type: 'deleteCandidate',
        candidateId: '111-c-en',
      }),
    ).toEqual({ ok: false, error: 'forbidden' });
  });

  it('sets a mock display name through the provider', async () => {
    const mock = new MockProvider();
    expect(
      await handleMessage(mock, {
        type: 'setDisplayName',
        displayName: 'Reader',
      }),
    ).toEqual({ ok: true, value: { displayName: 'Reader' } });
  });

  it('returns the mock profile for the local user', async () => {
    const mock = new MockProvider();
    expect(
      await handleMessage(mock, { type: 'getProfile', userId: 'you' }),
    ).toEqual({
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

  it('returns translated illusts and drops non-numeric ids', async () => {
    const mock = new MockProvider();
    expect(
      await handleMessage(mock, {
        type: 'getTranslatedIllusts',
        illustIds: ['111', 'nope', '333', '111'],
      }),
    ).toEqual({
      ok: true,
      value: [
        { illustId: '111', languages: ['en', 'es', 'pt'] },
        { illustId: '333', languages: ['en', 'pt'] },
      ],
    });
    expect(
      await handleMessage(mock, {
        type: 'getTranslatedIllusts',
        illustIds: ['abc'],
      }),
    ).toEqual({ ok: true, value: [] });
  });

  it('stores a mock translation request through the provider', async () => {
    const mock = new MockProvider();
    expect(
      await handleMessage(mock, { type: 'getRequests', illustId: '111' }),
    ).toEqual({
      ok: true,
      value: { counts: { en: 3, es: 1 }, mine: null },
    });
    expect(
      await handleMessage(mock, {
        type: 'setRequest',
        illustId: '111',
        language: 'es',
      }),
    ).toEqual({
      ok: true,
      value: { counts: { en: 3, es: 2 }, mine: 'es' },
    });
    expect(
      await handleMessage(mock, {
        type: 'setRequest',
        illustId: '111',
        language: null,
      }),
    ).toEqual({
      ok: true,
      value: { counts: { en: 3, es: 1 }, mine: null },
    });
  });
});

describe('isGetRequestsRequest and isSetRequestRequest', () => {
  it('accepts a getRequests message and a setRequest language or null', () => {
    expect(isGetRequestsRequest({ type: 'getRequests', illustId: '111' })).toBe(
      true,
    );
    expect(
      isSetRequestRequest({
        type: 'setRequest',
        illustId: '111',
        language: 'en',
      }),
    ).toBe(true);
    expect(
      isSetRequestRequest({
        type: 'setRequest',
        illustId: '111',
        language: null,
      }),
    ).toBe(true);
  });

  it('rejects unknown languages and incomplete request messages', () => {
    expect(isGetRequestsRequest({ type: 'getRequests' })).toBe(false);
    expect(
      isSetRequestRequest({
        type: 'setRequest',
        illustId: '111',
        language: 'ja',
      }),
    ).toBe(false);
    expect(
      isSetRequestRequest({
        type: 'setRequest',
        illustId: '111',
        language: 'xx',
      }),
    ).toBe(false);
  });
});

describe('isGetTranslatedIllustsRequest', () => {
  it('accepts a batch of illust ids within the cap', () => {
    expect(
      isGetTranslatedIllustsRequest({
        type: 'getTranslatedIllusts',
        illustIds: ['111', '333'],
      }),
    ).toBe(true);
  });

  it('rejects an empty list, a non-array, and more than 60 ids', () => {
    expect(
      isGetTranslatedIllustsRequest({
        type: 'getTranslatedIllusts',
        illustIds: [],
      }),
    ).toBe(false);
    expect(
      isGetTranslatedIllustsRequest({
        type: 'getTranslatedIllusts',
        illustIds: '111',
      }),
    ).toBe(false);
    expect(
      isGetTranslatedIllustsRequest({
        type: 'getTranslatedIllusts',
        illustIds: Array.from({ length: 61 }, (_, index) => String(index + 1)),
      }),
    ).toBe(false);
  });
});
