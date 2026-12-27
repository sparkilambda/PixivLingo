import { describe, expect, it } from 'vitest';
import { BIO_MAX, parseBio } from './bio';

describe('parseBio', () => {
  it('trims and accepts a short plain-text bio', () => {
    expect(parseBio('  Hello there  ')).toEqual({
      ok: true,
      bio: 'Hello there',
    });
  });

  it('clears a blank bio', () => {
    expect(parseBio('   ')).toEqual({ ok: true, bio: null });
    expect(parseBio('')).toEqual({ ok: true, bio: null });
  });

  it('accepts five lines and rejects a sixth', () => {
    expect(parseBio('a\nb\nc\nd\ne')).toEqual({
      ok: true,
      bio: 'a\nb\nc\nd\ne',
    });
    expect(parseBio('a\nb\nc\nd\ne\nf')).toEqual({
      ok: false,
      error: 'invalid_bio',
    });
  });

  it('rejects a bio longer than 300 characters', () => {
    expect(parseBio('a'.repeat(BIO_MAX))).toEqual({
      ok: true,
      bio: 'a'.repeat(BIO_MAX),
    });
    expect(parseBio('a'.repeat(BIO_MAX + 1))).toEqual({
      ok: false,
      error: 'invalid_bio',
    });
  });

  it('rejects URL-like text', () => {
    expect(parseBio('see https://example.com')).toEqual({
      ok: false,
      error: 'invalid_bio',
    });
    expect(parseBio('visit www.example.com')).toEqual({
      ok: false,
      error: 'invalid_bio',
    });
    expect(parseBio('go to example.com/about')).toEqual({
      ok: false,
      error: 'invalid_bio',
    });
  });

  it('rejects non-strings', () => {
    expect(parseBio(null)).toEqual({ ok: false, error: 'invalid_bio' });
    expect(parseBio(12)).toEqual({ ok: false, error: 'invalid_bio' });
  });
});
