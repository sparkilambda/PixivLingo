import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiBaseUrl, apiFetch, hasApi } from './api';

describe('apiBaseUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns undefined when the env var is missing', () => {
    vi.stubEnv('WXT_API_BASE_URL', '');
    expect(apiBaseUrl()).toBeUndefined();
    expect(hasApi()).toBe(false);
  });

  it('strips a trailing slash', () => {
    vi.stubEnv('WXT_API_BASE_URL', 'http://localhost:8787/');
    expect(apiBaseUrl()).toBe('http://localhost:8787');
    expect(hasApi()).toBe(true);
  });
});

describe('apiFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch without binding it to a host object', async () => {
    const fetchMock = vi.fn(function (this: unknown) {
      if (this != null && this !== globalThis) {
        throw new TypeError(
          "'fetch' called on an object that does not implement interface Window.",
        );
      }
      return Promise.resolve(new Response('ok'));
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await apiFetch('http://localhost:8787/health');

    expect(await response.text()).toBe('ok');
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
