import { describe, expect, it } from 'vitest';
import {
  displayNameKey,
  parseDisplayName,
  parseDisplayNameInput,
} from './display-name';

describe('parseDisplayName', () => {
  it('accepts a short Japanese name', () => {
    expect(parseDisplayName('太郎')).toBe('太郎');
  });

  it('normalizes compatibility characters and collapses spaces', () => {
    expect(parseDisplayName('  Ｔaro   Smith  ')).toBe('Taro Smith');
  });

  it('accepts letters, digits, and the allowed punctuation', () => {
    expect(parseDisplayName('A.B_c-9')).toBe('A.B_c-9');
  });

  it('rejects names that are too short or too long', () => {
    expect(parseDisplayName('A')).toBeNull();
    expect(parseDisplayName('a'.repeat(25))).toBeNull();
    expect(parseDisplayName('a'.repeat(24))).toBe('a'.repeat(24));
  });

  it('rejects emoji, punctuation edges, and control characters', () => {
    expect(parseDisplayName('Hi😀')).toBeNull();
    expect(parseDisplayName('.Hidden')).toBeNull();
    expect(parseDisplayName('Hidden.')).toBeNull();
    expect(parseDisplayName('Bad\nName')).toBeNull();
    expect(parseDisplayName('Bad\tName')).toBeNull();
    expect(parseDisplayName('Zero\u200bWidth')).toBeNull();
  });

  it('rejects non-strings', () => {
    expect(parseDisplayName(null)).toBeNull();
    expect(parseDisplayName(12)).toBeNull();
  });
});

describe('displayNameKey', () => {
  it('lowercases the normalized name', () => {
    expect(displayNameKey('Taro Smith')).toBe('taro smith');
  });
});

describe('parseDisplayNameInput', () => {
  it('treats null and blank strings as a clear', () => {
    expect(parseDisplayNameInput(null)).toEqual({ ok: true, name: null });
    expect(parseDisplayNameInput('   ')).toEqual({ ok: true, name: null });
  });

  it('returns a parsed name or a failure', () => {
    expect(parseDisplayNameInput('  Reader ')).toEqual({
      ok: true,
      name: 'Reader',
    });
    expect(parseDisplayNameInput('x')).toEqual({ ok: false });
    expect(parseDisplayNameInput(1)).toEqual({ ok: false });
  });
});
