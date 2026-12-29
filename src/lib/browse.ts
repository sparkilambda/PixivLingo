import { isRecord } from './guards';
import { isLanguageCode, type LanguageCode } from './languages';
import { parsePostMeta } from './posts';
import type {
  BrowseRecentPage,
  BrowseRegionEntry,
  BrowseRequestedEntry,
  BrowseRequestedPage,
  BrowseTranslatedEntry,
  BrowseTranslatedPage,
  BrowseTranslationEntry,
  BrowseUntranslatedPage,
  PostMeta,
} from './types';

export type BrowseTranslatedQuery = {
  language?: LanguageCode | null;
  q?: string;
  cursor?: string | null;
  following?: boolean;
};

export type BrowseRequestedQuery = {
  language: LanguageCode;
  cursor?: string | null;
};

export type BrowseRecentQuery = {
  language?: LanguageCode | null;
  cursor?: string | null;
  following?: boolean;
};

export type BrowseUntranslatedQuery = {
  language?: LanguageCode | null;
  cursor?: string | null;
};

function parsePostField(value: unknown): PostMeta | null | undefined {
  if (value === null) {
    return null;
  }
  const parsed = parsePostMeta(value);
  return parsed ?? undefined;
}

function parseLanguages(value: unknown): LanguageCode[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const languages: LanguageCode[] = [];
  for (const entry of value) {
    if (!isLanguageCode(entry)) {
      return null;
    }
    languages.push(entry);
  }
  return languages;
}

function parseTranslatedEntry(value: unknown): BrowseTranslatedEntry | null {
  if (!isRecord(value) || typeof value.illustId !== 'string') {
    return null;
  }
  const post = parsePostField(value.post);
  const languages = parseLanguages(value.languages);
  if (
    post === undefined ||
    !languages ||
    typeof value.lastTranslatedAt !== 'string'
  ) {
    return null;
  }
  return {
    illustId: value.illustId,
    post,
    languages,
    lastTranslatedAt: value.lastTranslatedAt,
  };
}

function parseRequestedEntry(value: unknown): BrowseRequestedEntry | null {
  if (!isRecord(value) || typeof value.illustId !== 'string') {
    return null;
  }
  const post = parsePostField(value.post);
  if (
    post === undefined ||
    typeof value.count !== 'number' ||
    typeof value.hasTranslations !== 'boolean'
  ) {
    return null;
  }
  return {
    illustId: value.illustId,
    post,
    count: value.count,
    hasTranslations: value.hasTranslations,
  };
}

function parseTranslationEntry(value: unknown): BrowseTranslationEntry | null {
  if (
    !isRecord(value) ||
    typeof value.illustId !== 'string' ||
    typeof value.candidateId !== 'string' ||
    !isLanguageCode(value.language) ||
    typeof value.text !== 'string' ||
    typeof value.original !== 'string' ||
    typeof value.authorName !== 'string' ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }
  const post = parsePostField(value.post);
  if (post === undefined) {
    return null;
  }
  return {
    illustId: value.illustId,
    post,
    candidateId: value.candidateId,
    language: value.language,
    text: value.text,
    original: value.original,
    authorName: value.authorName,
    createdAt: value.createdAt,
  };
}

function parseRegionEntry(value: unknown): BrowseRegionEntry | null {
  if (
    !isRecord(value) ||
    typeof value.illustId !== 'string' ||
    typeof value.regionId !== 'string' ||
    typeof value.original !== 'string' ||
    typeof value.pageIndex !== 'number' ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }
  const post = parsePostField(value.post);
  if (post === undefined) {
    return null;
  }
  return {
    illustId: value.illustId,
    post,
    regionId: value.regionId,
    original: value.original,
    pageIndex: value.pageIndex,
    createdAt: value.createdAt,
  };
}

function parsePage<T>(
  value: unknown,
  parseEntry: (entry: unknown) => T | null,
): { entries: T[]; nextCursor: string | null } | null {
  if (!isRecord(value) || !Array.isArray(value.entries)) {
    return null;
  }
  if (value.nextCursor !== null && typeof value.nextCursor !== 'string') {
    return null;
  }
  const entries: T[] = [];
  for (const entry of value.entries) {
    const parsed = parseEntry(entry);
    if (!parsed) {
      return null;
    }
    entries.push(parsed);
  }
  return { entries, nextCursor: value.nextCursor };
}

export function parseBrowseTranslatedPage(
  value: unknown,
): BrowseTranslatedPage | null {
  return parsePage(value, parseTranslatedEntry);
}

export function parseBrowseRequestedPage(
  value: unknown,
): BrowseRequestedPage | null {
  return parsePage(value, parseRequestedEntry);
}

export function parseBrowseRecentPage(value: unknown): BrowseRecentPage | null {
  return parsePage(value, parseTranslationEntry);
}

export function parseBrowseUntranslatedPage(
  value: unknown,
): BrowseUntranslatedPage | null {
  return parsePage(value, parseRegionEntry);
}

export function browseQueryString(
  params: Record<string, string | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value.length > 0) {
      search.set(key, value);
    }
  }
  const encoded = search.toString();
  return encoded.length > 0 ? `?${encoded}` : '';
}
