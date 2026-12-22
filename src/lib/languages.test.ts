import { describe, expect, it, vi } from 'vitest';
import {
  LANGUAGE_CODES,
  isLanguageCode,
  languageLabel,
  languageNames,
  matchesLanguageQuery,
  orderedPickerLanguages,
} from './languages';

describe('language catalogue', () => {
  it('lists unique codes, includes English, and leaves out Japanese', () => {
    expect(new Set(LANGUAGE_CODES).size).toBe(LANGUAGE_CODES.length);
    expect(LANGUAGE_CODES).toContain('en');
    expect(LANGUAGE_CODES).not.toContain('ja');
    expect(LANGUAGE_CODES.length).toBeGreaterThanOrEqual(40);
  });

  it('accepts catalogue codes and rejects others', () => {
    expect(isLanguageCode('en')).toBe(true);
    expect(isLanguageCode('fr')).toBe(true);
    expect(isLanguageCode('ja')).toBe(false);
    expect(isLanguageCode('xx')).toBe(false);
    expect(isLanguageCode('EN')).toBe(false);
  });

  it('names a language in its own locale and in English', () => {
    expect(languageNames('en')).toEqual({
      native: 'English',
      english: 'English',
    });
    expect(languageNames('es')).toEqual({
      native: 'Español',
      english: 'Spanish',
    });
    expect(languageNames('pt').native).toBe('Português');
    expect(languageNames('fr').native).toBe('Français');
    expect(languageLabel('en')).toBe('English');
  });

  it('falls back to the code when DisplayNames throws', () => {
    const spy = vi.spyOn(Intl, 'DisplayNames').mockImplementation(() => {
      throw new Error('unsupported');
    });

    expect(languageNames('fr')).toEqual({ native: 'Fr', english: 'Fr' });
    spy.mockRestore();
  });

  it('matches a search against the code, native name, or English name', () => {
    expect(matchesLanguageQuery('fr', 'fr')).toBe(true);
    expect(matchesLanguageQuery('fr', 'French')).toBe(true);
    expect(matchesLanguageQuery('fr', languageNames('fr').native)).toBe(true);
    expect(matchesLanguageQuery('fr', 'german')).toBe(false);
  });

  it('puts preferred languages first in the submit picker', () => {
    expect(orderedPickerLanguages(['pt', 'es']).slice(0, 3)).toEqual([
      'pt',
      'es',
      'en',
    ]);
    expect(orderedPickerLanguages(['en'])).toHaveLength(LANGUAGE_CODES.length);
  });
});
