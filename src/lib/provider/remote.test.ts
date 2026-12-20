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
  score: 10,
  authorId: 'author-a',
};

const draft: TranslationDraft = {
  kind: 'region',
  illustId: '111',
  pageIndex: 0,
  box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
  original: 'こんにちは',
  translation: { language: 'en', text: 'Hello' },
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

    await expect(provider.getRegions('111')).resolves.toEqual([region]);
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

    expect(await provider.getRegions('111')).toEqual([region]);
    expect(await provider.getTranslations('111', '111-r1')).toEqual([
      candidate,
    ]);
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

  it('throws when the response is not ok or the body is malformed', async () => {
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

    await expect(failing.getRegions('111')).rejects.toThrow(
      'Remote provider request failed: 500',
    );
    await expect(malformed.getRegions('111')).rejects.toThrow(
      'malformed region list',
    );
  });

  it('does not submit, stores no rating, and returns empty knowledge', async () => {
    const provider = new RemoteProvider(
      'http://localhost:8787',
      async () => null,
      (async () => jsonResponse([])) as typeof fetch,
    );

    await expect(provider.submit(draft)).rejects.toThrow(
      'submit is not available until step 10',
    );
    await expect(provider.rate('111-c-en', 1)).resolves.toBeUndefined();
    expect(await provider.getKnowledge()).toEqual({ entries: [] });
  });
});
