import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TranslationDraft } from '../types';
import { RemoteProvider } from './remote';

const region = {
  id: '111-r1',
  illustId: '111',
  pageIndex: 0,
  box: { x: 0.08, y: 0.12, width: 0.42, height: 0.1 },
  original: 'こんにちは',
};

const candidate = {
  id: '111-c-en',
  regionId: '111-r1',
  language: 'en',
  text: 'Hello',
  upvotes: 10,
  downvotes: 0,
  score: 0.72,
  authorId: 'author-a',
  authorName: 'author-a',
};

const draft: TranslationDraft = {
  kind: 'region',
  illustId: '111',
  pageIndex: 0,
  box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
  original: 'こんにちは',
  flags: [],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('RemoteProvider', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads regions through the default fetch helper', async () => {
    const fetchMock = vi.fn(function (this: unknown) {
      if (this != null && this !== globalThis) {
        throw new TypeError(
          "'fetch' called on an object that does not implement interface Window.",
        );
      }
      return Promise.resolve(jsonResponse([region]));
    });
    vi.stubGlobal('fetch', fetchMock);
    const provider = new RemoteProvider('http://localhost:8787', () =>
      Promise.resolve(null),
    );

    await expect(provider.getRegions('111', [])).resolves.toEqual({
      ok: true,
      value: [region],
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('requests encoded region and translation URLs', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void init;
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (url.endsWith('/regions')) {
        return Promise.resolve(jsonResponse([region]));
      }
      return Promise.resolve(jsonResponse([candidate]));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );

    expect(await provider.getRegions('111', [])).toEqual({
      ok: true,
      value: [region],
    });
    expect(await provider.getTranslations('111', '111-r1')).toEqual({
      ok: true,
      value: [candidate],
    });
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(
      'http://localhost:8787/v1/illusts/111/regions',
    );
    expect(fetchImpl.mock.calls[0]?.[1]?.headers).toBeInstanceOf(Headers);
    expect(fetchImpl.mock.calls[1]?.[0]).toBe(
      'http://localhost:8787/v1/illusts/111/regions/111-r1/translations',
    );
    expect(fetchImpl.mock.calls[1]?.[1]?.headers).toBeInstanceOf(Headers);
  });

  it('requests region previews for the given languages', async () => {
    const previewRegion = {
      ...region,
      previews: [{ id: '111-c-en', language: 'en', text: 'Hello' }],
    };
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(jsonResponse([previewRegion]));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );

    expect(await provider.getRegions('111', ['en', 'pt'])).toEqual({
      ok: true,
      value: [previewRegion],
    });
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(
      'http://localhost:8787/v1/illusts/111/regions?languages=en,pt',
    );
  });

  it('returns unavailable when region previews are malformed', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () =>
        Promise.resolve(
          jsonResponse([{ ...region, previews: [{ id: '111-c-en' }] }]),
        ),
    );

    await expect(provider.getRegions('111', ['en'])).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
  });

  it('sends a Bearer token only when signed in', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(jsonResponse([]));
    });
    const signedOut = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );
    const signedIn = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );

    await signedOut.getRegions('111', []);
    await signedIn.getRegions('111', []);

    const signedOutHeaders = new Headers(fetchImpl.mock.calls[0]?.[1]?.headers);
    const signedInHeaders = new Headers(fetchImpl.mock.calls[1]?.[1]?.headers);
    expect(signedOutHeaders.get('Authorization')).toBeNull();
    expect(signedInHeaders.get('Authorization')).toBe('Bearer session-token');
  });

  it('returns unavailable when the response is not ok or the body is malformed', async () => {
    const failing = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse({ error: 'nope' }, 500)),
    );
    const malformed = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse({ id: '111-r1' })),
    );

    await expect(failing.getRegions('111', [])).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
    await expect(malformed.getRegions('111', [])).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
  });

  it('returns empty knowledge', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse([])),
    );

    expect(await provider.getKnowledge()).toEqual({ entries: [] });
  });

  it('rejects a vote when signed out', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse({ counted: true })),
    );

    await expect(provider.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });
  });

  it('puts and deletes a vote with the bearer token', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      if (init?.method === 'DELETE') {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(jsonResponse({ counted: false }));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );

    await expect(provider.rate('111-c-en', 1)).resolves.toEqual({
      ok: true,
      value: { counted: false },
    });
    await expect(provider.rate('111-c-en', null)).resolves.toEqual({
      ok: true,
      value: { counted: true },
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8787/v1/candidates/111-c-en/vote',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ value: 1 }),
      }),
    );
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8787/v1/candidates/111-c-en/vote',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('maps vote status codes to rate errors', async () => {
    const unauthorized = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'unauthorized' }, 401)),
    );
    const own = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'own_candidate' }, 403)),
    );
    const missing = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'not_found' }, 404)),
    );
    const limited = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'rate_limited' }, 429)),
    );
    const failed = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'nope' }, 500)),
    );

    await expect(unauthorized.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });
    await expect(own.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'own_candidate',
    });
    await expect(missing.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'not_found',
    });
    await expect(limited.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'rate_limited',
    });
    await expect(failed.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
  });

  it('rejects submit when signed out', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse({ regionId: 'r1' }, 201)),
    );

    await expect(provider.submit(draft)).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });
  });

  it('posts a region draft with the bearer token', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(jsonResponse({ regionId: 'r1' }, 201));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );

    await expect(provider.submit(draft)).resolves.toEqual({
      ok: true,
      value: { regionId: 'r1' },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/illusts/111/regions',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          pageIndex: 0,
          box: draft.box,
          original: 'こんにちは',
          flags: [],
        }),
      }),
    );
    const headers = new Headers(fetchImpl.mock.calls[0]?.[1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer session-token');
  });

  it('maps submit status codes to submit errors', async () => {
    const unauthorized = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'unauthorized' }, 401)),
    );
    const invalid = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'invalid_submission' }, 400)),
    );
    const missing = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'not_found' }, 404)),
    );
    const failed = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'nope' }, 500)),
    );
    const candidate: TranslationDraft = {
      kind: 'translation',
      illustId: '111',
      regionId: '111-r1',
      language: 'en',
      text: 'Hello',
      flags: [],
    };

    await expect(unauthorized.submit(candidate)).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });
    await expect(invalid.submit(candidate)).resolves.toEqual({
      ok: false,
      error: 'invalid',
    });
    await expect(missing.submit(candidate)).resolves.toEqual({
      ok: false,
      error: 'not_found',
    });
    await expect(failed.submit(candidate)).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
  });

  it('maps a restricted submit to the end time', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () =>
        Promise.resolve(
          jsonResponse({ error: 'restricted', until: 'permanent' }, 403),
        ),
    );

    await expect(provider.submit(draft)).resolves.toEqual({
      ok: false,
      error: 'restricted',
      until: 'permanent',
    });
  });

  it('maps a 403 that is not a restriction to forbidden', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'forbidden' }, 403)),
    );

    await expect(provider.submit(draft)).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });
  });

  it('deletes a region and maps a remaining-translation conflict', async () => {
    const deleted = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(new Response(null, { status: 204 })),
    );
    const blocked = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () =>
        Promise.resolve(
          jsonResponse({ error: 'region_has_translations' }, 409),
        ),
    );

    await expect(deleted.deleteRegion('111', '111-r1')).resolves.toEqual({
      ok: true,
    });
    await expect(blocked.deleteRegion('111', '111-r1')).resolves.toEqual({
      ok: false,
      error: 'has_translations',
    });
  });

  it('puts a region original and maps an invalid body', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    const edited = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );
    const invalid = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'invalid' }, 400)),
    );

    await expect(
      edited.editRegion('111', '111-r1', {
        original: 'やあ',
        box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
      }),
    ).resolves.toEqual({
      ok: true,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/regions/111-r1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          original: 'やあ',
          box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
        }),
      }),
    );
    await expect(
      invalid.editRegion('111', '111-r1', { original: '' }),
    ).resolves.toEqual({
      ok: false,
      error: 'invalid',
    });
  });

  it('reads a profile with the bearer token and maps status codes', async () => {
    const profile = {
      id: 'user-1',
      username: 'reader',
      displayName: null,
      role: 'user',
      joinedAt: '2026-01-01T00:00:00.000Z',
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
    };
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(jsonResponse(profile));
    });
    const signedIn = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );
    const signedOut = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );

    await expect(signedIn.getProfile('user-1')).resolves.toEqual({
      ok: true,
      value: profile,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/users/user-1/profile',
      expect.objectContaining({
        headers: { Authorization: 'Bearer session-token' },
      }),
    );
    await expect(signedOut.getProfile('user-1')).resolves.toEqual({
      ok: true,
      value: profile,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/users/user-1/profile',
      expect.objectContaining({
        headers: {},
      }),
    );

    const forbidden = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'forbidden' }, 403)),
    );
    await expect(forbidden.getProfile('user-2')).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });

    const missing = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'not_found' }, 404)),
    );
    await expect(missing.getProfile('missing')).resolves.toEqual({
      ok: false,
      error: 'not_found',
    });

    const malformed = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ id: 'user-1' })),
    );
    await expect(malformed.getProfile('user-1')).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });

    const hidden = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse({ error: 'profile_private' }, 403)),
    );
    await expect(hidden.getProfile('user-2')).resolves.toEqual({
      ok: false,
      error: 'private',
    });
  });

  it('patches a profile and lists works with an optional token', async () => {
    const profile = {
      id: 'user-1',
      username: 'reader',
      displayName: null,
      role: 'user',
      joinedAt: '2026-01-01T00:00:00.000Z',
      counts: { regions: 0, translations: 0, followers: 0, following: 0 },
      achievements: [],
      tags: [],
      viewerFollows: false,
      restriction: null,
      bio: 'Hello',
      links: [],
      visibility: 'public',
      hideActivity: false,
      activityHidden: false,
      activity: [],
    };
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      if (init?.method === 'PATCH') {
        return Promise.resolve(jsonResponse(profile));
      }
      return Promise.resolve(jsonResponse({ entries: [], nextCursor: null }));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
      () => Promise.resolve('user-1'),
    );

    await expect(provider.updateProfile({ bio: 'Hello' })).resolves.toEqual({
      ok: true,
      value: profile,
    });
    await expect(provider.listProfileWorks('user-1')).resolves.toEqual({
      ok: true,
      value: { entries: [], nextCursor: null },
    });
  });

  it('puts and lifts a restriction with the bearer token', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      if (init?.method === 'DELETE') {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(jsonResponse({ until: 'permanent' }));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );

    await expect(provider.restrictUser('user-2', 'ban')).resolves.toEqual({
      ok: true,
    });
    await expect(provider.restrictUser('user-2', null)).resolves.toEqual({
      ok: true,
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8787/v1/users/user-2/restriction',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ kind: 'ban' }),
      }),
    );
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8787/v1/users/user-2/restriction',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('follows and unfollows with the bearer token', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      if (init?.method === 'DELETE') {
        return Promise.resolve(jsonResponse({ following: 0, followers: 0 }));
      }
      return Promise.resolve(jsonResponse({ following: 1, followers: 1 }));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );

    await expect(provider.setFollow('user-2', true)).resolves.toEqual({
      ok: true,
      value: { following: 1, followers: 1 },
    });
    await expect(provider.setFollow('user-2', false)).resolves.toEqual({
      ok: true,
      value: { following: 0, followers: 0 },
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8787/v1/users/user-2/follow',
      expect.objectContaining({ method: 'PUT' }),
    );
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8787/v1/users/user-2/follow',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('maps follow error statuses', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'profile_private' }, 403)),
    );
    await expect(provider.setFollow('user-2', true)).resolves.toEqual({
      ok: false,
      error: 'private',
    });
  });

  it('sets a display name and maps error statuses', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(jsonResponse({ displayName: 'Reader' }));
    });
    const signedIn = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
      () => Promise.resolve('user-1'),
    );
    const signedOut = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
      () => Promise.resolve(null),
    );

    await expect(signedIn.setDisplayName('Reader')).resolves.toEqual({
      ok: true,
      value: { displayName: 'Reader' },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/users/user-1/display-name',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ displayName: 'Reader' }),
      }),
    );
    await expect(signedOut.setDisplayName('Reader')).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });

    const taken = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'display_name_taken' }, 409)),
      () => Promise.resolve('user-1'),
    );
    await expect(taken.setDisplayName('Reader')).resolves.toEqual({
      ok: false,
      error: 'taken',
    });
  });

  it('creates a report and maps already_reported', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(jsonResponse({ id: 'report-1' }, 201));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );
    await expect(
      provider.createReport({
        kind: 'translation',
        candidateId: '111-c-en',
        reason: 'wrong',
      }),
    ).resolves.toEqual({ ok: true, value: { id: 'report-1' } });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/reports',
      expect.objectContaining({ method: 'POST' }),
    );

    const duplicate = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'already_reported' }, 409)),
    );
    await expect(
      duplicate.createReport({
        kind: 'translation',
        candidateId: '111-c-en',
        reason: 'wrong',
      }),
    ).resolves.toEqual({ ok: false, error: 'already_reported' });
  });

  it('lists reports and the moderation log for a moderator', async () => {
    const reportPage = {
      reports: [
        {
          id: 'report-1',
          kind: 'translation',
          reason: 'wrong',
          note: null,
          createdAt: '2026-12-20T00:00:00.000Z',
          reporter: { id: 'user-1', name: 'reader' },
          region: {
            id: '111-r1',
            illustId: '111',
            pageIndex: 0,
            original: 'こんにちは',
            box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
            deleted: false,
            author: { id: 'author-a', name: 'author-a' },
          },
          candidate: {
            id: '111-c-en',
            language: 'en',
            text: 'Hello',
            deleted: false,
            author: { id: 'author-a', name: 'author-a' },
          },
          suggestedText: null,
          suggestedBox: null,
        },
      ],
      nextCursor: null,
    };
    const logPage = {
      entries: [
        {
          id: 'action-1',
          action: 'dismiss_report',
          targetType: 'report',
          targetId: 'report-1',
          until: null,
          createdAt: '2026-12-20T00:00:00.000Z',
          actor: { id: 'user-mod', name: 'mod' },
          illustId: null,
          reportKind: 'translation',
          targetName: null,
        },
      ],
      nextCursor: null,
    };
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (init?.method === 'POST') {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (url.includes('/v1/moderation/actions')) {
        return Promise.resolve(jsonResponse(logPage));
      }
      return Promise.resolve(jsonResponse(reportPage));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );
    await expect(provider.listReports()).resolves.toEqual({
      ok: true,
      value: reportPage,
    });
    await expect(provider.listModerationLog()).resolves.toEqual({
      ok: true,
      value: logPage,
    });
    await expect(
      provider.resolveReport('report-1', 'dismiss'),
    ).resolves.toEqual({ ok: true });
  });

  it('reads request counts and drops unknown language codes', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return Promise.resolve(
        jsonResponse({
          counts: { en: 3, ja: 9, xx: 1 },
          mine: null,
        }),
      );
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );

    await expect(provider.getRequests('111')).resolves.toEqual({
      ok: true,
      value: { counts: { en: 3 }, mine: null },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/illusts/111/request',
      expect.objectContaining({}),
    );
  });

  it('puts a request language and deletes to clear it', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      if (init?.method === 'DELETE') {
        return Promise.resolve(jsonResponse({ counts: { en: 3 }, mine: null }));
      }
      return Promise.resolve(jsonResponse({ counts: { es: 2 }, mine: 'es' }));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      fetchImpl,
    );

    await expect(provider.setRequest('111', 'es')).resolves.toEqual({
      ok: true,
      value: { counts: { es: 2 }, mine: 'es' },
    });
    await expect(provider.setRequest('111', null)).resolves.toEqual({
      ok: true,
      value: { counts: { en: 3 }, mine: null },
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8787/v1/illusts/111/request',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ language: 'es' }),
      }),
    );
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8787/v1/illusts/111/request',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('reads a translated browse page', async () => {
    const page = {
      entries: [
        {
          illustId: '111',
          post: {
            title: 'Fixture morning',
            artistName: 'Fixture artist A',
            artistId: '99',
            r18: false,
          },
          languages: ['en'],
          lastTranslatedAt: '2026-12-20T00:00:00.000Z',
        },
      ],
      nextCursor: null,
    };
    const fetchImpl = vi.fn((input: RequestInfo | URL) => {
      void input;
      return Promise.resolve(jsonResponse(page));
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );
    await expect(
      provider.browseTranslated({ language: 'en', q: 'Fixture' }),
    ).resolves.toEqual({ ok: true, value: page });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/browse/translated?language=en&q=Fixture',
      expect.anything(),
    );
    await expect(
      provider.browseTranslated({ following: true }),
    ).resolves.toEqual({ ok: true, value: page });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/browse/translated?following=1',
      expect.anything(),
    );
    fetchImpl.mockImplementation(() =>
      Promise.resolve(jsonResponse({ entries: [], nextCursor: null })),
    );
    await expect(provider.browseRecent({ following: true })).resolves.toEqual({
      ok: true,
      value: { entries: [], nextCursor: null },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/browse/recent?following=1',
      expect.anything(),
    );
  });

  it('reads translated illusts and drops unknown language codes', async () => {
    const fetchImpl = vi.fn((input: RequestInfo | URL) => {
      void input;
      return Promise.resolve(
        jsonResponse({
          illusts: [
            { illustId: '111', languages: ['en', 'ja', 'es'] },
            { illustId: '333', languages: ['pt'] },
          ],
        }),
      );
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      fetchImpl,
    );

    await expect(
      provider.getTranslatedIllusts(['111', '333']),
    ).resolves.toEqual({
      ok: true,
      value: [
        { illustId: '111', languages: ['en', 'es'] },
        { illustId: '333', languages: ['pt'] },
      ],
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/illusts/translated?ids=111,333',
      expect.anything(),
    );
  });

  it('maps request write status codes', async () => {
    const signedOut = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve(null),
      () => Promise.resolve(jsonResponse({ counts: {}, mine: null })),
    );
    await expect(signedOut.setRequest('111', 'en')).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });

    const limited = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'rate_limited' }, 429)),
    );
    await expect(limited.setRequest('111', 'en')).resolves.toEqual({
      ok: false,
      error: 'rate_limited',
    });

    const invalid = new RemoteProvider(
      'http://localhost:8787',
      () => Promise.resolve('session-token'),
      () => Promise.resolve(jsonResponse({ error: 'invalid_language' }, 400)),
    );
    await expect(invalid.setRequest('111', 'en')).resolves.toEqual({
      ok: false,
      error: 'invalid_language',
    });
  });
});
