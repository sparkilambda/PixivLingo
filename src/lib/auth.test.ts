import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthClient } from './auth';
import { getSession, sessionItem } from './storage';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AuthClient', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores the session after a successful verify', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        token: 'session-token',
        user: { id: 'user-1', email: 'reader@example.com', role: 'moderator' },
        expiresAt: '2027-01-19T00:00:00.000Z',
      }),
    );
    const auth = new AuthClient(
      'http://localhost:8787',
      fetchImpl as typeof fetch,
    );

    const result = await auth.verifyCode('reader@example.com', '123456');

    expect(result).toEqual({
      ok: true,
      value: {
        token: 'session-token',
        userId: 'user-1',
        email: 'reader@example.com',
        expiresAt: '2027-01-19T00:00:00.000Z',
        role: 'moderator',
      },
    });
    expect(await getSession()).toEqual(result.ok ? result.value : null);
  });

  it('clears the stored session on a 401', async () => {
    await sessionItem.setValue({
      token: 'stale',
      userId: 'user-1',
      email: 'reader@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'user',
    });
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse({ error: 'unauthorized' }, 401)) as typeof fetch);

    expect(await auth.getSession()).toBeNull();
    expect(await getSession()).toBeNull();
  });

  it('clears the local session even if sign-out cannot reach the API', async () => {
    await sessionItem.setValue({
      token: 'session-token',
      userId: 'user-1',
      email: 'reader@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'user',
    });
    const auth = new AuthClient('http://localhost:8787', (async () => {
      throw new Error('offline');
    }) as typeof fetch);

    await auth.signOut();

    expect(await getSession()).toBeNull();
  });

  it('requests a login code through the default fetch helper', async () => {
    const fetchMock = vi.fn(function (this: unknown) {
      if (this != null && this !== globalThis) {
        throw new TypeError(
          "'fetch' called on an object that does not implement interface Window.",
        );
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const auth = new AuthClient('http://localhost:8787');

    await expect(auth.requestCode('reader@example.com')).resolves.toEqual({
      ok: true,
      value: undefined,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('maps a missing mail sender to mail_unavailable', async () => {
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse({ error: 'mail_unavailable' }, 503)) as typeof fetch);

    expect(await auth.requestCode('reader@example.com')).toEqual({
      ok: false,
      error: 'mail_unavailable',
    });
  });
});
