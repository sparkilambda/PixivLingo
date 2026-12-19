import { storage } from 'wxt/utils/storage';

export const MODES = ['translation', 'study', 'disabled'] as const;
export type Mode = (typeof MODES)[number];

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]['code'];

export type VoteValue = 1 | -1;
export type Votes = Record<string, VoteValue>;

export const DEFAULT_MODE: Mode = 'disabled';
export const DEFAULT_LANGUAGE: LanguageCode = 'en';
export const DEFAULT_LANGUAGES: LanguageCode[] = [DEFAULT_LANGUAGE];
export const DEFAULT_DEBUG_OVERLAY = false;
export const DEFAULT_VOTES: Votes = {};

function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}

export function parseMode(value: unknown): Mode {
  return MODES.includes(value as Mode) ? (value as Mode) : DEFAULT_MODE;
}

export function parseLanguage(value: unknown): LanguageCode {
  return isLanguageCode(value) ? value : DEFAULT_LANGUAGE;
}

export function parseLanguages(value: unknown): LanguageCode[] {
  if (!Array.isArray(value)) {
    return [...DEFAULT_LANGUAGES];
  }

  const seen = new Set<LanguageCode>();
  const languages: LanguageCode[] = [];
  for (const entry of value) {
    if (!isLanguageCode(entry) || seen.has(entry)) {
      continue;
    }
    seen.add(entry);
    languages.push(entry);
  }

  return languages.length > 0 ? languages : [...DEFAULT_LANGUAGES];
}

export function parseDebugOverlay(value: unknown): boolean {
  return value === true;
}

export function parseVotes(value: unknown): Votes {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }

  const votes: Votes = {};
  for (const [candidateId, vote] of Object.entries(value)) {
    if (vote === 1 || vote === -1) {
      votes[candidateId] = vote;
    }
  }
  return votes;
}

export const modeItem = storage.defineItem<Mode>('local:mode', {
  fallback: DEFAULT_MODE,
});

export const languageItem = storage.defineItem<LanguageCode>(
  'local:preferredLanguage',
  {
    fallback: DEFAULT_LANGUAGE,
  },
);

export const languagesItem = storage.defineItem<LanguageCode[]>(
  'local:preferredLanguages',
  {
    fallback: DEFAULT_LANGUAGES,
  },
);

export const debugOverlayItem = storage.defineItem<boolean>(
  'local:debugOverlay',
  {
    fallback: DEFAULT_DEBUG_OVERLAY,
  },
);

export const votesItem = storage.defineItem<Votes>('local:votes', {
  fallback: DEFAULT_VOTES,
});

export async function getMode(): Promise<Mode> {
  return parseMode(await modeItem.getValue());
}

export async function getLanguage(): Promise<LanguageCode> {
  return parseLanguage(await languageItem.getValue());
}

export async function getLanguages(): Promise<LanguageCode[]> {
  const stored = await storage.getItem('local:preferredLanguages');
  if (stored !== null && stored !== undefined) {
    return parseLanguages(stored);
  }

  const legacy = await storage.getItem('local:preferredLanguage');
  if (legacy !== null && legacy !== undefined) {
    return [parseLanguage(legacy)];
  }

  return [...DEFAULT_LANGUAGES];
}

export async function getDebugOverlay(): Promise<boolean> {
  return parseDebugOverlay(await debugOverlayItem.getValue());
}

export async function getVotes(): Promise<Votes> {
  return parseVotes(await votesItem.getValue());
}
