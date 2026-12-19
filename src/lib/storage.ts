import { storage } from 'wxt/utils/storage';

export const MODES = ['translation', 'study', 'disabled'] as const;
export type Mode = (typeof MODES)[number];

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]['code'];

export const DEFAULT_MODE: Mode = 'disabled';
export const DEFAULT_LANGUAGE: LanguageCode = 'en';
export const DEFAULT_DEBUG_OVERLAY = false;

export function parseMode(value: unknown): Mode {
  return MODES.includes(value as Mode) ? (value as Mode) : DEFAULT_MODE;
}

export function parseLanguage(value: unknown): LanguageCode {
  return LANGUAGES.some((language) => language.code === value)
    ? (value as LanguageCode)
    : DEFAULT_LANGUAGE;
}

export function parseDebugOverlay(value: unknown): boolean {
  return value === true;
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

export const debugOverlayItem = storage.defineItem<boolean>(
  'local:debugOverlay',
  {
    fallback: DEFAULT_DEBUG_OVERLAY,
  },
);

export async function getMode(): Promise<Mode> {
  return parseMode(await modeItem.getValue());
}

export async function getLanguage(): Promise<LanguageCode> {
  return parseLanguage(await languageItem.getValue());
}

export async function getDebugOverlay(): Promise<boolean> {
  return parseDebugOverlay(await debugOverlayItem.getValue());
}
