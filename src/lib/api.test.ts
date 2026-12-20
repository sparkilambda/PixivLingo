import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiBaseUrl, hasApi } from './api';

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
