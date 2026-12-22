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
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
    );

    await expect(provider.getRegions('111')).resolves.toEqual({
      ok: true,
      value: [region],
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('requests encoded region and translation URLs', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/regions')) {
        return jsonResponse([region]);
      }
      return jsonResponse([candidate]);
    });
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      fetchImpl as typeof fetch,
    );

    expect(await provider.getRegions('111')).toEqual({
      ok: true,
      value: [region],
    });
    expect(await provider.getTranslations('111', '111-r1')).toEqual({
      ok: true,
      value: [candidate],
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8787/v1/illusts/111/regions',
      expect.objectContaining({ headers: expect.any(Headers) }),
    );
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8787/v1/illusts/111/regions/111-r1/translations',
      expect.objectContaining({ headers: expect.any(Headers) }),
    );
  });

  it('sends a Bearer token only when signed in', async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void input;
        void init;
        return jsonResponse([]);
      },
    );
    const signedOut = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      fetchImpl as typeof fetch,
    );
    const signedIn = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      fetchImpl as typeof fetch,
    );

    await signedOut.getRegions('111');
    await signedIn.getRegions('111');

    const signedOutHeaders = new Headers(fetchImpl.mock.calls[0]?.[1]?.headers);
    const signedInHeaders = new Headers(fetchImpl.mock.calls[1]?.[1]?.headers);
    expect(signedOutHeaders.get('Authorization')).toBeNull();
    expect(signedInHeaders.get('Authorization')).toBe('Bearer session-token');
  });

  it('returns unavailable when the response is not ok or the body is malformed', async () => {
    const failing = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      (async () => jsonResponse({ error: 'nope' }, 500)) as typeof fetch,
    );
    const malformed = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      (async () => jsonResponse({ id: '111-r1' })) as typeof fetch,
    );

    await expect(failing.getRegions('111')).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
    await expect(malformed.getRegions('111')).resolves.toEqual({
      ok: false,
      error: 'unavailable',
    });
  });

  it('returns empty knowledge', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      (async () => jsonResponse([])) as typeof fetch,
    );

    expect(await provider.getKnowledge()).toEqual({ entries: [] });
  });

  it('rejects a vote when signed out', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      (async () => jsonResponse({ counted: true })) as typeof fetch,
    );

    await expect(provider.rate('111-c-en', 1)).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });
  });

  it('puts and deletes a vote with the bearer token', async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void input;
        if (init?.method === 'DELETE') {
          return new Response(null, { status: 204 });
        }
        return jsonResponse({ counted: false });
      },
    );
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      fetchImpl as typeof fetch,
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
      async () => 'session-token',
      (async () =>
        jsonResponse({ error: 'unauthorized' }, 401)) as typeof fetch,
    );
    const own = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () =>
        jsonResponse({ error: 'own_candidate' }, 403)) as typeof fetch,
    );
    const missing = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () => jsonResponse({ error: 'not_found' }, 404)) as typeof fetch,
    );
    const limited = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () =>
        jsonResponse({ error: 'rate_limited' }, 429)) as typeof fetch,
    );
    const failed = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () => jsonResponse({ error: 'nope' }, 500)) as typeof fetch,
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
      async () => null,
      (async () => jsonResponse({ regionId: 'r1' }, 201)) as typeof fetch,
    );

    await expect(provider.submit(draft)).resolves.toEqual({
      ok: false,
      error: 'unauthorized',
    });
  });

  it('posts a region draft with the bearer token', async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void input;
        void init;
        return jsonResponse({ regionId: 'r1' }, 201);
      },
    );
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      fetchImpl as typeof fetch,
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
      async () => 'session-token',
      (async () =>
        jsonResponse({ error: 'unauthorized' }, 401)) as typeof fetch,
    );
    const invalid = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () =>
        jsonResponse({ error: 'invalid_submission' }, 400)) as typeof fetch,
    );
    const missing = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () => jsonResponse({ error: 'not_found' }, 404)) as typeof fetch,
    );
    const failed = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () => jsonResponse({ error: 'nope' }, 500)) as typeof fetch,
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
      async () => 'session-token',
      (async () =>
        jsonResponse(
          { error: 'restricted', until: 'permanent' },
          403,
        )) as typeof fetch,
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
      async () => 'session-token',
      (async () => jsonResponse({ error: 'forbidden' }, 403)) as typeof fetch,
    );

    await expect(provider.submit(draft)).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });
  });

  it('deletes a region and maps a remaining-translation conflict', async () => {
    const deleted = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () => new Response(null, { status: 204 })) as typeof fetch,
    );
    const blocked = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      (async () =>
        jsonResponse(
          { error: 'region_has_translations' },
          409,
        )) as typeof fetch,
    );

    await expect(deleted.deleteRegion('111', '111-r1')).resolves.toEqual({
      ok: true,
    });
    await expect(blocked.deleteRegion('111', '111-r1')).resolves.toEqual({
      ok: false,
      error: 'has_translations',
    });
  });

  it('puts and lifts a restriction with the bearer token', async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void input;
        if (init?.method === 'DELETE') {
          return new Response(null, { status: 204 });
        }
        return jsonResponse({ until: 'permanent' });
      },
    );
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => 'session-token',
      fetchImpl as typeof fetch,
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
});
