import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthClient } from './auth';
import { getSession, sessionItem } from './storage';

const sessionBody = {
  token: 'session-token',
  user: {
    id: 'user-1',
    username: 'reader',
    email: 'reader@example.com',
    role: 'moderator',
  },
  expiresAt: '2027-01-19T00:00:00.000Z',
};

const storedSession = {
  token: 'session-token',
  userId: 'user-1',
  username: 'reader',
  email: 'reader@example.com',
  expiresAt: '2027-01-19T00:00:00.000Z',
  role: 'moderator' as const,
};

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

  it('stores the session after a successful sign-in', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(sessionBody));
    const auth = new AuthClient(
      'http://localhost:8787',
      fetchImpl as typeof fetch,
    );

    const result = await auth.signIn('reader', 'correct horse');

    expect(result).toEqual({ ok: true, value: storedSession });
    expect(await getSession()).toEqual(storedSession);
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/auth/sign-in',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('stores the session after a successful sign-up', async () => {
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse({
        ...sessionBody,
        user: { ...sessionBody.user, role: 'user' },
      })) as typeof fetch);

    const result = await auth.signUp(
      'reader',
      'reader@example.com',
      'correct horse',
    );

    expect(result.ok).toBe(true);
    expect(await getSession()).toMatchObject({
      username: 'reader',
      role: 'user',
    });
  });

  it('maps a taken username', async () => {
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse({ error: 'username_taken' }, 409)) as typeof fetch);

    expect(
      await auth.signUp('reader', 'reader@example.com', 'correct horse'),
    ).toEqual({
      ok: false,
      error: 'username_taken',
    });
  });

  it('maps a lockout', async () => {
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse(
        { error: 'locked', until: '2026-12-21T12:15:00.000Z' },
        429,
      )) as typeof fetch);

    expect(await auth.signIn('reader', 'correct horse')).toEqual({
      ok: false,
      error: 'locked',
    });
  });

  it('refreshes the username from the session response', async () => {
    await sessionItem.setValue({ ...storedSession, username: 'old_name' });
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse({
        id: 'user-1',
        username: 'reader',
        email: 'reader@example.com',
        role: 'moderator',
      })) as typeof fetch);

    expect(await auth.getSession()).toMatchObject({ username: 'reader' });
  });

  it('clears the stored session on a 401', async () => {
    await sessionItem.setValue({ ...storedSession, role: 'user' });
    const auth = new AuthClient('http://localhost:8787', (async () =>
      jsonResponse({ error: 'unauthorized' }, 401)) as typeof fetch);

    expect(await auth.getSession()).toBeNull();
    expect(await getSession()).toBeNull();
  });

  it('clears the local session even if sign-out cannot reach the API', async () => {
    await sessionItem.setValue({ ...storedSession, role: 'user' });
    const auth = new AuthClient('http://localhost:8787', (async () => {
      throw new Error('offline');
    }) as typeof fetch);

    await auth.signOut();

    expect(await getSession()).toBeNull();
  });

  it('signs in through the default fetch helper', async () => {
    const fetchMock = vi.fn(function (this: unknown) {
      if (this != null && this !== globalThis) {
        throw new TypeError(
          "'fetch' called on an object that does not implement interface Window.",
        );
      }
      return Promise.resolve(jsonResponse(sessionBody));
    });
    vi.stubGlobal('fetch', fetchMock);
    const auth = new AuthClient('http://localhost:8787');

    await expect(auth.signIn('reader', 'correct horse')).resolves.toEqual({
      ok: true,
      value: storedSession,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
