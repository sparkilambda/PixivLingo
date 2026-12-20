import { describe, expect, it } from 'vitest';
import { apiHostMatchPatterns } from './api-host';

describe('apiHostMatchPatterns', () => {
  it('omits the port so Firefox accepts the pattern', () => {
    expect(apiHostMatchPatterns('http://localhost:8787')).toEqual([
      'http://localhost/*',
      'http://127.0.0.1/*',
    ]);
  });

  it('also grants localhost when the URL uses 127.0.0.1', () => {
    expect(apiHostMatchPatterns('http://127.0.0.1:8787/')).toEqual([
      'http://127.0.0.1/*',
      'http://localhost/*',
    ]);
  });

  it('keeps a workers.dev host without adding localhost', () => {
    expect(
      apiHostMatchPatterns('https://pixiv-lingo-api.example.workers.dev'),
    ).toEqual(['https://pixiv-lingo-api.example.workers.dev/*']);
  });

  it('returns no patterns for an empty or invalid URL', () => {
    expect(apiHostMatchPatterns('')).toEqual([]);
    expect(apiHostMatchPatterns('not a url')).toEqual([]);
  });
});
