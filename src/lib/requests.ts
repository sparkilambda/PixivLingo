import { isRecord } from './guards';
import { isLanguageCode, type LanguageCode } from './languages';
import type { TranslationRequests } from './types';

/** Parse a Worker or message payload. Unknown language codes are dropped. */
export function parseTranslationRequests(
  value: unknown,
): TranslationRequests | null {
  if (!isRecord(value) || !isRecord(value.counts)) {
    return null;
  }
  if (value.mine !== null && !isLanguageCode(value.mine)) {
    return null;
  }

  const counts: Partial<Record<LanguageCode, number>> = {};
  for (const [code, count] of Object.entries(value.counts)) {
    if (!isLanguageCode(code) || typeof count !== 'number' || count < 0) {
      continue;
    }
    if (!Number.isFinite(count)) {
      continue;
    }
    counts[code] = count;
  }

  return { counts, mine: value.mine };
}
