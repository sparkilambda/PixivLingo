import { storage } from 'wxt/utils/storage';
import { wilsonLowerBound } from './ranking';
import {
  ROLES,
  type Role,
  type TextRegion,
  type TranslationCandidate,
} from './types';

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

export const PROVIDER_SOURCES = ['mock', 'remote'] as const;
export type ProviderSource = (typeof PROVIDER_SOURCES)[number];

export type Session = {
  token: string;
  userId: string;
  username: string;
  email: string;
  expiresAt: string;
  role: Role;
};

export type AccountForm = 'sign-in' | 'sign-up';

export type AccountDraft = {
  form: AccountForm;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type MockSubmissions = {
  regions: TextRegion[];
  candidates: TranslationCandidate[];
};

export const DEFAULT_MODE: Mode = 'disabled';
export const DEFAULT_LANGUAGE: LanguageCode = 'en';
export const DEFAULT_LANGUAGES: LanguageCode[] = [DEFAULT_LANGUAGE];
export const DEFAULT_DEBUG_OVERLAY = false;
export const DEFAULT_VOTES: Votes = {};
export const DEFAULT_PROVIDER_SOURCE: ProviderSource = 'mock';
export const DEFAULT_SESSION: Session | null = null;
export const DEFAULT_ACCOUNT_DRAFT: AccountDraft | null = null;
export const DEFAULT_AUTH_SESSION_CHECKED_AT: number | null = null;
export const DEFAULT_MOCK_SUBMISSIONS: MockSubmissions = {
  regions: [],
  candidates: [],
};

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

export function parseProviderSource(value: unknown): ProviderSource {
  return PROVIDER_SOURCES.includes(value as ProviderSource)
    ? (value as ProviderSource)
    : DEFAULT_PROVIDER_SOURCE;
}

export function parseAccountDraft(value: unknown): AccountDraft | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  if (
    typeof record.username !== 'string' ||
    typeof record.email !== 'string' ||
    typeof record.password !== 'string' ||
    typeof record.confirmPassword !== 'string'
  ) {
    return null;
  }

  if (
    record.username.length === 0 &&
    record.email.length === 0 &&
    record.password.length === 0 &&
    record.confirmPassword.length === 0
  ) {
    return null;
  }

  const form = parseAccountForm(
    record.form,
    record.email,
    record.confirmPassword,
  );

  return {
    form,
    username: record.username.toLowerCase(),
    email: record.email,
    password: record.password,
    confirmPassword: record.confirmPassword,
  };
}

function parseAccountForm(
  form: unknown,
  email: string,
  confirmPassword: string,
): AccountForm {
  if (form === 'sign-in' || form === 'sign-up') {
    return form;
  }

  return email.length > 0 || confirmPassword.length > 0 ? 'sign-up' : 'sign-in';
}

export function parseAuthSessionCheckedAt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function parseSession(value: unknown): Session | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  if (
    typeof record.token !== 'string' ||
    record.token.length === 0 ||
    typeof record.userId !== 'string' ||
    record.userId.length === 0 ||
    typeof record.username !== 'string' ||
    record.username.length === 0 ||
    typeof record.email !== 'string' ||
    record.email.length === 0 ||
    typeof record.expiresAt !== 'string' ||
    record.expiresAt.length === 0
  ) {
    return null;
  }

  return {
    token: record.token,
    userId: record.userId,
    username: record.username,
    email: record.email,
    expiresAt: record.expiresAt,
    role: ROLES.includes(record.role as Role) ? (record.role as Role) : 'user',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNormalizedBox(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.x === 'number' &&
    typeof value.y === 'number' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number'
  );
}

function parseStoredRegion(value: unknown): TextRegion | null {
  if (!isRecord(value) || !isNormalizedBox(value.box)) {
    return null;
  }
  if (
    typeof value.id !== 'string' ||
    typeof value.illustId !== 'string' ||
    typeof value.pageIndex !== 'number' ||
    typeof value.original !== 'string'
  ) {
    return null;
  }

  const box = value.box as TextRegion['box'];
  const region: TextRegion = {
    id: value.id,
    illustId: value.illustId,
    pageIndex: value.pageIndex,
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
    original: value.original,
  };
  if (typeof value.authorId === 'string' || value.authorId === null) {
    region.authorId = value.authorId;
  }
  return region;
}

function parseStoredCandidate(value: unknown): TranslationCandidate | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.id !== 'string' ||
    typeof value.regionId !== 'string' ||
    typeof value.language !== 'string' ||
    typeof value.text !== 'string' ||
    typeof value.authorId !== 'string'
  ) {
    return null;
  }

  const upvotes =
    typeof value.upvotes === 'number' && value.upvotes >= 0 ? value.upvotes : 0;
  const downvotes =
    typeof value.downvotes === 'number' && value.downvotes >= 0
      ? value.downvotes
      : 0;

  return {
    id: value.id,
    regionId: value.regionId,
    language: value.language,
    text: value.text,
    upvotes,
    downvotes,
    score: wilsonLowerBound(upvotes, downvotes),
    authorId: value.authorId,
  };
}

export function parseMockSubmissions(value: unknown): MockSubmissions {
  if (!isRecord(value)) {
    return { regions: [], candidates: [] };
  }

  const regions = Array.isArray(value.regions)
    ? value.regions
        .map(parseStoredRegion)
        .filter((region): region is TextRegion => region !== null)
    : [];
  const candidates = Array.isArray(value.candidates)
    ? value.candidates
        .map(parseStoredCandidate)
        .filter(
          (candidate): candidate is TranslationCandidate => candidate !== null,
        )
    : [];

  return { regions, candidates };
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

export const providerSourceItem = storage.defineItem<ProviderSource>(
  'local:providerSource',
  {
    fallback: DEFAULT_PROVIDER_SOURCE,
  },
);

export const sessionItem = storage.defineItem<Session | null>('local:session', {
  fallback: DEFAULT_SESSION,
});

export const accountDraftItem = storage.defineItem<AccountDraft | null>(
  'session:accountDraft',
  {
    fallback: DEFAULT_ACCOUNT_DRAFT,
  },
);

export const authSessionCheckedAtItem = storage.defineItem<number | null>(
  'session:authSessionCheckedAt',
  {
    fallback: DEFAULT_AUTH_SESSION_CHECKED_AT,
  },
);

export const mockSubmissionsItem = storage.defineItem<MockSubmissions>(
  'local:mockSubmissions',
  {
    fallback: DEFAULT_MOCK_SUBMISSIONS,
  },
);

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

export async function setVotes(value: Votes): Promise<void> {
  await votesItem.setValue(parseVotes(value));
}

export async function getProviderSource(): Promise<ProviderSource> {
  return parseProviderSource(await providerSourceItem.getValue());
}

export async function getSession(): Promise<Session | null> {
  return parseSession(await sessionItem.getValue());
}

export async function getAccountDraft(): Promise<AccountDraft | null> {
  return parseAccountDraft(await accountDraftItem.getValue());
}

export async function getAuthSessionCheckedAt(): Promise<number | null> {
  return parseAuthSessionCheckedAt(await authSessionCheckedAtItem.getValue());
}

export async function getSessionToken(): Promise<string | null> {
  return (await getSession())?.token ?? null;
}

export async function getMockSubmissions(): Promise<MockSubmissions> {
  return parseMockSubmissions(await mockSubmissionsItem.getValue());
}

export async function setMockSubmissions(
  value: MockSubmissions,
): Promise<void> {
  await mockSubmissionsItem.setValue(parseMockSubmissions(value));
}
