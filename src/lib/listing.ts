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

function parseTranslatedIllust(value: unknown): TranslatedIllust | null {
  if (!isRecord(value) || typeof value.illustId !== 'string') {
    return null;
  }
  const languages = parseLanguages(value.languages);
  if (!languages) {
    return null;
  }
  return { illustId: value.illustId, languages };
}

/** Parse the provider/message list. Unknown language codes are dropped. */
export function parseTranslatedIllustList(
  value: unknown,
): TranslatedIllust[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const illusts: TranslatedIllust[] = [];
  for (const entry of value) {
    const parsed = parseTranslatedIllust(entry);
    if (!parsed) {
      return null;
    }
    illusts.push(parsed);
  }
  return illusts;
}

/** Parse a Worker payload. Unknown language codes are dropped. */
export function parseTranslatedIllusts(
  value: unknown,
): TranslatedIllust[] | null {
  if (!isRecord(value)) {
    return null;
  }
  return parseTranslatedIllustList(value.illusts);
}
