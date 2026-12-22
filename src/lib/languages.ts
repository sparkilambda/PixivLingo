export const LANGUAGE_CODES = [
  'en',
  'es',
  'pt',
  'fr',
  'de',
  'it',
  'nl',
  'pl',
  'ru',
  'uk',
  'cs',
  'sk',
  'hu',
  'ro',
  'bg',
  'hr',
  'sr',
  'el',
  'tr',
  'ar',
  'he',
  'fa',
  'hi',
  'bn',
  'th',
  'vi',
  'id',
  'ms',
  'ko',
  'zh',
  'sv',
  'da',
  'nb',
  'fi',
  'ca',
  'tl',
  'sw',
  'ta',
  'ur',
  'lt',
] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export type LanguageNames = {
  native: string;
  english: string;
};

const LANGUAGE_CODE_SET: ReadonlySet<string> = new Set(LANGUAGE_CODES);

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && LANGUAGE_CODE_SET.has(value);
}

function displayName(locale: string, code: string): string {
  try {
    return (
      new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code
    );
  } catch {
    return code;
  }
}

function capitalizeLanguageName(name: string, locale: string): string {
  const first = [...name][0];
  if (first === undefined) {
    return name;
  }
  return first.toLocaleUpperCase(locale) + name.slice(first.length);
}

export function languageNames(code: string): LanguageNames {
  return {
    native: capitalizeLanguageName(displayName(code, code), code),
    english: capitalizeLanguageName(displayName('en', code), 'en'),
  };
}

export function languageLabel(code: string): string {
  return languageNames(code).native;
}

export function matchesLanguageQuery(code: string, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  if (needle.length === 0) {
    return true;
  }

  const names = languageNames(code);
  return (
    code.toLocaleLowerCase().includes(needle) ||
    names.native.toLocaleLowerCase().includes(needle) ||
    names.english.toLocaleLowerCase().includes(needle)
  );
}

export function orderedPickerLanguages(
  preferred: readonly LanguageCode[],
): LanguageCode[] {
  const seen = new Set<LanguageCode>();
  const ordered: LanguageCode[] = [];
  for (const code of preferred) {
    if (!isLanguageCode(code) || seen.has(code)) {
      continue;
    }
    seen.add(code);
    ordered.push(code);
  }
  for (const code of LANGUAGE_CODES) {
    if (seen.has(code)) {
      continue;
    }
    seen.add(code);
    ordered.push(code);
  }
  return ordered;
}
