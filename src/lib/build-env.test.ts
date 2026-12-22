import { describe, expect, it } from 'vitest';
import { assertBuildEnv, isMockBuild } from './build-env';

describe('isMockBuild', () => {
  it('turns mock on only for true', () => {
    expect(isMockBuild('true')).toBe(true);
    expect(isMockBuild(' true ')).toBe(true);
    expect(isMockBuild('false')).toBe(false);
    expect(isMockBuild('')).toBe(false);
    expect(isMockBuild(undefined)).toBe(false);
  });
});

describe('assertBuildEnv', () => {
  it('allows a mock build without an API URL', () => {
    expect(() =>
      assertBuildEnv({ useMock: true, apiBaseUrl: '' }),
    ).not.toThrow();
  });

  it('allows a remote build with an http or https URL', () => {
    expect(() =>
      assertBuildEnv({
        useMock: false,
        apiBaseUrl: 'http://localhost:8787',
      }),
    ).not.toThrow();
    expect(() =>
      assertBuildEnv({
        useMock: false,
        apiBaseUrl: 'https://pixiv-lingo-api.example.workers.dev',
      }),
    ).not.toThrow();
  });

  it('rejects a remote build when the API URL is missing', () => {
    expect(() => assertBuildEnv({ useMock: false, apiBaseUrl: '' })).toThrow(
      /WXT_API_BASE_URL is required/,
    );
    expect(() => assertBuildEnv({ useMock: false, apiBaseUrl: '   ' })).toThrow(
      /WXT_API_BASE_URL is required/,
    );
  });

  it('rejects a remote build when the API URL is not http or https', () => {
    expect(() =>
      assertBuildEnv({ useMock: false, apiBaseUrl: 'not a url' }),
    ).toThrow(/http or https/);
    expect(() =>
      assertBuildEnv({ useMock: false, apiBaseUrl: 'ftp://example.com' }),
    ).toThrow(/http or https/);
  });
});
