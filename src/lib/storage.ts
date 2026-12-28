import { storage } from 'wxt/utils/storage';
import { isRecord, oneOf, parseNormalizedBox, parseRole } from './guards';
import { isLanguageCode, type LanguageCode } from './languages';
import { parsePostMeta, type PostMeta } from './posts';
import { wilsonLowerBound } from './ranking';
import { type Role, type TextRegion, type TranslationCandidate } from './types';

export const MODES = ['translation', 'study', 'disabled'] as const;
export type Mode = (typeof MODES)[number];
export type { LanguageCode };

export type VoteValue = 1 | -1;
export type Votes = Record<string, VoteValue>;

export type Session = {
  token: string;
  userId: string;
  username: string;
  email: string;
  expiresAt: string;
  role: Role;
};

/** Session fields that may cross the extension message boundary. */
export type PublicSession = Omit<Session, 'token'>;

export type AccountForm = 'sign-in' | 'sign-up';

export type AccountDraft = {
  form: AccountForm;
  username: string;
  email: string;
};

export type MockSubmissions = {
  regions: TextRegion[];
  candidates: TranslationCandidate[];
};

export type MockRequests = Record<string, LanguageCode>;

export type MockPosts = Record<string, PostMeta>;

export type MockProfile = {
  bio: string | null;
  links: { url: string; platform: string | null }[];
  visibility: 'private' | 'public';
  hideActivity: boolean;
};

export type MockReport = {
  id: string;
  kind: 'translation' | 'region_edit';
  regionId: string;
  candidateId: string | null;
  reason: string | null;
  note: string | null;
  original: string | null;
  box: { x: number; y: number; width: number; height: number } | null;
  status: 'open';
  createdAt: string;
};

export const KEYS = {
  mode: 'local:mode',
  preferredLanguage: 'local:preferredLanguage',
  preferredLanguages: 'local:preferredLanguages',
  votes: 'local:votes',
  session: 'local:session',
  accountDraft: 'session:accountDraft',
  authSessionCheckedAt: 'session:authSessionCheckedAt',
  mockSubmissions: 'local:mockSubmissions',
  mockDisplayName: 'local:mockDisplayName',
  mockReports: 'local:mockReports',
  mockRequests: 'local:mockRequests',
  mockPosts: 'local:mockPosts',
  mockProfile: 'local:mockProfile',
} as const;

export const DEFAULT_MODE: Mode = 'translation';
export const DEFAULT_LANGUAGE: LanguageCode = 'en';
export const DEFAULT_LANGUAGES: LanguageCode[] = [DEFAULT_LANGUAGE];
export const DEFAULT_VOTES: Votes = {};
export const DEFAULT_SESSION: Session | null = null;
export const DEFAULT_ACCOUNT_DRAFT: AccountDraft | null = null;
export const DEFAULT_AUTH_SESSION_CHECKED_AT: number | null = null;
export const DEFAULT_MOCK_SUBMISSIONS: MockSubmissions = {
  regions: [],
  candidates: [],
};
export const DEFAULT_MOCK_DISPLAY_NAME: string | null = null;
export const DEFAULT_MOCK_REPORTS: MockReport[] = [];
export const DEFAULT_MOCK_REQUESTS: MockRequests = {};
export const DEFAULT_MOCK_POSTS: MockPosts = {};
export const DEFAULT_MOCK_PROFILE: MockProfile = {
  bio: null,
  links: [],
  visibility: 'private',
  hideActivity: false,
};

export function parseMode(value: unknown): Mode {
  return oneOfMode(value) ? value : DEFAULT_MODE;
}

function oneOfMode(value: unknown): value is Mode {
  return oneOf(MODES, value);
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

export function parseAccountDraft(value: unknown): AccountDraft | null {
  if (!isRecord(value)) {
    return null;
  }

  const record = value;
  if (typeof record.username !== 'string' || typeof record.email !== 'string') {
    return null;
  }

  if (record.username.length === 0 && record.email.length === 0) {
    return null;
  }

  const form = parseAccountForm(record.form, record.email);

  return {
    form,
    username: record.username.toLowerCase(),
    email: record.email,
  };
}

function parseAccountForm(form: unknown, email: string): AccountForm {
  if (form === 'sign-in' || form === 'sign-up') {
    return form;
  }

  return email.length > 0 ? 'sign-up' : 'sign-in';
}

export function parseAuthSessionCheckedAt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function parseSession(value: unknown): Session | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.token !== 'string' ||
    value.token.length === 0 ||
    typeof value.userId !== 'string' ||
    value.userId.length === 0 ||
    typeof value.username !== 'string' ||
    value.username.length === 0 ||
    typeof value.email !== 'string' ||
    value.email.length === 0 ||
    typeof value.expiresAt !== 'string' ||
    value.expiresAt.length === 0
  ) {
    return null;
  }

  return {
    token: value.token,
    userId: value.userId,
    username: value.username,
    email: value.email,
    expiresAt: value.expiresAt,
    role: parseRole(value.role),
  };
}

function parseStoredRegion(value: unknown): TextRegion | null {
  if (!isRecord(value)) {
    return null;
  }
  const box = parseNormalizedBox(value.box);
  if (!box) {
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

  const region: TextRegion = {
    id: value.id,
    illustId: value.illustId,
    pageIndex: value.pageIndex,
    box,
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
    authorName:
      typeof value.authorName === 'string' && value.authorName.length > 0
        ? value.authorName
        : value.authorId,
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
  if (!isRecord(value)) {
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

export const modeItem = storage.defineItem<Mode>(KEYS.mode, {
  fallback: DEFAULT_MODE,
});

export const languagesItem = storage.defineItem<LanguageCode[]>(
  KEYS.preferredLanguages,
  {
    fallback: DEFAULT_LANGUAGES,
    version: 2,
    migrations: {
      2: (value) => parseLanguages(value),
    },
  },
);

export const votesItem = storage.defineItem<Votes>(KEYS.votes, {
  fallback: DEFAULT_VOTES,
});

export const sessionItem = storage.defineItem<Session | null>(KEYS.session, {
  fallback: DEFAULT_SESSION,
});

export const accountDraftItem = storage.defineItem<AccountDraft | null>(
  KEYS.accountDraft,
  {
    fallback: DEFAULT_ACCOUNT_DRAFT,
  },
);

export const authSessionCheckedAtItem = storage.defineItem<number | null>(
  KEYS.authSessionCheckedAt,
  {
    fallback: DEFAULT_AUTH_SESSION_CHECKED_AT,
  },
);

export const mockSubmissionsItem = storage.defineItem<MockSubmissions>(
  KEYS.mockSubmissions,
  {
    fallback: DEFAULT_MOCK_SUBMISSIONS,
  },
);

export const mockDisplayNameItem = storage.defineItem<string | null>(
  KEYS.mockDisplayName,
  {
    fallback: DEFAULT_MOCK_DISPLAY_NAME,
  },
);

export const mockReportsItem = storage.defineItem<MockReport[]>(
  KEYS.mockReports,
  {
    fallback: DEFAULT_MOCK_REPORTS,
  },
);

export const mockRequestsItem = storage.defineItem<MockRequests>(
  KEYS.mockRequests,
  {
    fallback: DEFAULT_MOCK_REQUESTS,
  },
);

export const mockPostsItem = storage.defineItem<MockPosts>(KEYS.mockPosts, {
  fallback: DEFAULT_MOCK_POSTS,
});

export const mockProfileItem = storage.defineItem<MockProfile>(
  KEYS.mockProfile,
  {
    fallback: DEFAULT_MOCK_PROFILE,
  },
);

export async function getMode(): Promise<Mode> {
  return parseMode(await modeItem.getValue());
}

export async function getLanguages(): Promise<LanguageCode[]> {
  const stored = await storage.getItem(KEYS.preferredLanguages);
  if (stored !== null && stored !== undefined) {
    return parseLanguages(await languagesItem.getValue());
  }

  const legacy = await storage.getItem(KEYS.preferredLanguage);
  if (legacy !== null && legacy !== undefined) {
    const migrated = [parseLanguage(legacy)];
    await languagesItem.setValue(migrated);
    await storage.removeItem(KEYS.preferredLanguage);
    return migrated;
  }

  return parseLanguages(await languagesItem.getValue());
}

export async function getVotes(): Promise<Votes> {
  return parseVotes(await votesItem.getValue());
}

export async function setVotes(value: Votes): Promise<void> {
  await votesItem.setValue(parseVotes(value));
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

export function parseMockDisplayName(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export async function getMockDisplayName(): Promise<string | null> {
  return parseMockDisplayName(await mockDisplayNameItem.getValue());
}

export async function setMockDisplayName(value: string | null): Promise<void> {
  await mockDisplayNameItem.setValue(parseMockDisplayName(value));
}

function parseMockReport(value: unknown): MockReport | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.id !== 'string' ||
    (value.kind !== 'translation' && value.kind !== 'region_edit') ||
    typeof value.regionId !== 'string' ||
    (value.candidateId !== null && typeof value.candidateId !== 'string') ||
    (value.reason !== null && typeof value.reason !== 'string') ||
    (value.note !== null && typeof value.note !== 'string') ||
    (value.original !== null && typeof value.original !== 'string') ||
    value.status !== 'open' ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }
  const box = value.box === null ? null : parseNormalizedBox(value.box);
  if (value.box !== null && !box) {
    return null;
  }
  return {
    id: value.id,
    kind: value.kind,
    regionId: value.regionId,
    candidateId: value.candidateId,
    reason: value.reason,
    note: value.note,
    original: value.original,
    box,
    status: 'open',
    createdAt: value.createdAt,
  };
}

export function parseMockReports(value: unknown): MockReport[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map(parseMockReport)
    .filter((report): report is MockReport => report !== null);
}

export async function getMockReports(): Promise<MockReport[]> {
  return parseMockReports(await mockReportsItem.getValue());
}

export async function setMockReports(value: MockReport[]): Promise<void> {
  await mockReportsItem.setValue(parseMockReports(value));
}

export function parseMockRequests(value: unknown): MockRequests {
  if (!isRecord(value)) {
    return {};
  }
  const requests: MockRequests = {};
  for (const [illustId, language] of Object.entries(value)) {
    if (illustId.length === 0 || !isLanguageCode(language)) {
      continue;
    }
    requests[illustId] = language;
  }
  return requests;
}

export async function getMockRequests(): Promise<MockRequests> {
  return parseMockRequests(await mockRequestsItem.getValue());
}

export async function setMockRequests(value: MockRequests): Promise<void> {
  await mockRequestsItem.setValue(parseMockRequests(value));
}

export function parseMockPosts(value: unknown): MockPosts {
  if (!isRecord(value)) {
    return {};
  }
  const posts: MockPosts = {};
  for (const [illustId, meta] of Object.entries(value)) {
    const parsed = parsePostMeta(meta);
    if (illustId.length === 0 || !parsed) {
      continue;
    }
    posts[illustId] = parsed;
  }
  return posts;
}

export async function getMockPosts(): Promise<MockPosts> {
  return parseMockPosts(await mockPostsItem.getValue());
}

export async function setMockPosts(value: MockPosts): Promise<void> {
  await mockPostsItem.setValue(parseMockPosts(value));
}

export function parseMockProfile(value: unknown): MockProfile {
  if (!isRecord(value)) {
    return { ...DEFAULT_MOCK_PROFILE, links: [] };
  }
  const links: MockProfile['links'] = [];
  if (Array.isArray(value.links)) {
    for (const entry of value.links) {
      if (
        isRecord(entry) &&
        typeof entry.url === 'string' &&
        (entry.platform === null || typeof entry.platform === 'string')
      ) {
        links.push({ url: entry.url, platform: entry.platform });
      }
    }
  }
  return {
    bio: typeof value.bio === 'string' ? value.bio : null,
    links,
    visibility: value.visibility === 'public' ? 'public' : 'private',
    hideActivity: value.hideActivity === true,
  };
}

export async function getMockProfile(): Promise<MockProfile> {
  return parseMockProfile(await mockProfileItem.getValue());
}

export async function setMockProfile(value: MockProfile): Promise<void> {
  await mockProfileItem.setValue(parseMockProfile(value));
}
