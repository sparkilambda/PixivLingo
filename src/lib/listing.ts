import { isRecord } from './guards';
import { isLanguageCode, type LanguageCode } from './languages';
import type { TranslatedIllust } from './types';

/** Pixiv search pages show 60 cards. D1 also caps bound parameters at 100. */
export const LISTING_BATCH_MAX = 60;

export type { TranslatedIllust };

function parseLanguages(value: unknown): LanguageCode[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const languages: LanguageCode[] = [];
  for (const entry of value) {
    if (!isLanguageCode(entry) || languages.includes(entry)) {
      continue;
    }
    languages.push(entry);
  }
  return languages;
}

/** Parse a Worker or message payload. Unknown language codes are dropped. */
export function parseTranslatedIllusts(
  value: unknown,
): TranslatedIllust[] | null {
  if (!isRecord(value) || !Array.isArray(value.illusts)) {
    return null;
  }
  const illusts: TranslatedIllust[] = [];
  for (const entry of value.illusts) {
    if (!isRecord(entry) || typeof entry.illustId !== 'string') {
      return null;
    }
    const languages = parseLanguages(entry.languages);
    if (!languages) {
      return null;
    }
    illusts.push({ illustId: entry.illustId, languages });
  }
  return illusts;
}
