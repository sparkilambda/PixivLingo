import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AuthClient,
  SESSION_REFRESH_DEBOUNCE_MS,
  SESSION_REFRESH_MIN_INTERVAL_MS,
} from './auth';
import { authSessionCheckedAtItem, getSession, sessionItem } from './storage';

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

async function readSession(auth: AuthClient) {
  const pending = auth.getSession();
  await vi.advanceTimersByTimeAsync(SESSION_REFRESH_DEBOUNCE_MS);
  return pending;
}

describe('AuthClient', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stores the session after a successful sign-in', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(jsonResponse(sessionBody)));
    const auth = new AuthClient('http://localhost:8787', fetchImpl);

    const result = await auth.signIn('reader', 'correct horse');

    expect(result).toEqual({ ok: true, value: storedSession });
    expect(await getSession()).toEqual(storedSession);
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://localhost:8787/v1/auth/sign-in',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('stores the session after a successful sign-up', async () => {
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(
        jsonResponse({
          ...sessionBody,
          user: { ...sessionBody.user, role: 'user' },
        }),
      ),
    );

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
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(jsonResponse({ error: 'username_taken' }, 409)),
    );

    expect(
      await auth.signUp('reader', 'reader@example.com', 'correct horse'),
    ).toEqual({
      ok: false,
      error: 'username_taken',
    });
  });

  it('maps a lockout', async () => {
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(
        jsonResponse(
          { error: 'locked', until: '2026-12-21T12:15:00.000Z' },
          429,
        ),
      ),
    );

    expect(await auth.signIn('reader', 'correct horse')).toEqual({
      ok: false,
      error: 'locked',
    });
  });

  it('refreshes the username from the session response', async () => {
    await sessionItem.setValue({ ...storedSession, username: 'old_name' });
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(
        jsonResponse({
          id: 'user-1',
          username: 'reader',
          email: 'reader@example.com',
          role: 'moderator',
          expiresAt: '2027-02-01T00:00:00.000Z',
        }),
      ),
    );

    expect(await readSession(auth)).toMatchObject({
      username: 'reader',
      expiresAt: '2027-02-01T00:00:00.000Z',
    });
  });

  it('clears the stored session on a 401', async () => {
    await sessionItem.setValue({ ...storedSession, role: 'user' });
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.resolve(jsonResponse({ error: 'unauthorized' }, 401)),
    );

    expect(await readSession(auth)).toBeNull();
    expect(await getSession()).toBeNull();
  });

  it('debounces overlapping session checks into one Worker request', async () => {
    await sessionItem.setValue(storedSession);
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        jsonResponse({
          id: 'user-1',
          username: 'reader',
          email: 'reader@example.com',
          role: 'moderator',
        }),
      ),
    );
    const auth = new AuthClient('http://localhost:8787', fetchImpl);

    const first = auth.getSession();
    const second = auth.getSession();
    await vi.advanceTimersByTimeAsync(SESSION_REFRESH_DEBOUNCE_MS);

    await expect(first).resolves.toMatchObject({ username: 'reader' });
    await expect(second).resolves.toMatchObject({ username: 'reader' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('skips the Worker when the session was checked recently', async () => {
    await sessionItem.setValue(storedSession);
    await authSessionCheckedAtItem.setValue(Date.now());
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        jsonResponse({
          id: 'user-1',
          username: 'reader',
          email: 'reader@example.com',
          role: 'moderator',
        }),
      ),
    );
    const auth = new AuthClient('http://localhost:8787', fetchImpl);

    await expect(auth.getSession()).resolves.toEqual(storedSession);
    expect(fetchImpl).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(SESSION_REFRESH_MIN_INTERVAL_MS);
    const pending = auth.getSession();
    await vi.advanceTimersByTimeAsync(SESSION_REFRESH_DEBOUNCE_MS);
    await expect(pending).resolves.toMatchObject({ username: 'reader' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('clears the local session even if sign-out cannot reach the API', async () => {
    await sessionItem.setValue({ ...storedSession, role: 'user' });
    const auth = new AuthClient('http://localhost:8787', () =>
      Promise.reject(new Error('offline')),
    );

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
