import { describe, expect, it } from 'vitest';
import { parseTranslationRequests } from './requests';

describe('parseTranslationRequests', () => {
  it('keeps catalogue counts and drops unknown codes', () => {
    expect(
      parseTranslationRequests({
        counts: { en: 3, ja: 2, es: 1 },
        mine: 'es',
      }),
    ).toEqual({ counts: { en: 3, es: 1 }, mine: 'es' });
  });

  it('rejects a missing counts object or an unknown mine language', () => {
    expect(parseTranslationRequests({ counts: {}, mine: 'ja' })).toBeNull();
    expect(parseTranslationRequests({ mine: null })).toBeNull();
  });
});
