import { describe, expect, it } from 'vitest';
import { badgeLabel, deriveBadges } from './badges';

describe('deriveBadges', () => {
  it('returns no badges when the user has no contributions', () => {
    expect(deriveBadges({ role: 'user', regions: 0, translations: 0 })).toEqual(
      [],
    );
  });

  it('awards the first region and first translation badges', () => {
    expect(deriveBadges({ role: 'user', regions: 1, translations: 0 })).toEqual(
      ['first_region'],
    );
    expect(deriveBadges({ role: 'user', regions: 0, translations: 1 })).toEqual(
      ['first_translation'],
    );
  });

  it('keeps only the highest translation milestone', () => {
    expect(deriveBadges({ role: 'user', regions: 0, translations: 9 })).toEqual(
      ['first_translation'],
    );
    expect(
      deriveBadges({ role: 'user', regions: 0, translations: 10 }),
    ).toEqual(['first_translation', 'translations_10']);
    expect(
      deriveBadges({ role: 'user', regions: 0, translations: 49 }),
    ).toEqual(['first_translation', 'translations_10']);
    expect(
      deriveBadges({ role: 'user', regions: 0, translations: 50 }),
    ).toEqual(['first_translation', 'translations_50']);
    expect(
      deriveBadges({ role: 'user', regions: 0, translations: 100 }),
    ).toEqual(['first_translation', 'translations_100']);
    expect(
      deriveBadges({ role: 'user', regions: 0, translations: 500 }),
    ).toEqual(['first_translation', 'translations_500']);
    expect(
      deriveBadges({ role: 'user', regions: 0, translations: 1000 }),
    ).toEqual(['first_translation', 'translations_1000']);
  });

  it('adds the moderator badge from the role', () => {
    expect(
      deriveBadges({ role: 'moderator', regions: 0, translations: 0 }),
    ).toEqual(['moderator']);
    expect(
      deriveBadges({ role: 'moderator', regions: 1, translations: 10 }),
    ).toEqual([
      'moderator',
      'first_region',
      'first_translation',
      'translations_10',
    ]);
  });
});

describe('badgeLabel', () => {
  it('returns the display text for each badge', () => {
    expect(badgeLabel('moderator')).toBe('Moderator');
    expect(badgeLabel('first_region')).toBe('First region');
    expect(badgeLabel('first_translation')).toBe('First translation');
    expect(badgeLabel('translations_10')).toBe('10 translations');
    expect(badgeLabel('translations_50')).toBe('50 translations');
    expect(badgeLabel('translations_100')).toBe('100 translations');
    expect(badgeLabel('translations_500')).toBe('500 translations');
    expect(badgeLabel('translations_1000')).toBe('1000 translations');
  });
});
