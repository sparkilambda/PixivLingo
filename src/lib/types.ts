/** A box whose coordinates are fractions of the artwork image, each in 0..1. */
export type NormalizedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const ROLES = ['user', 'moderator'] as const;
export type Role = (typeof ROLES)[number];

export const RESTRICTION_KINDS = ['timeout_1d', 'timeout_7d', 'ban'] as const;
export type RestrictionKind = (typeof RESTRICTION_KINDS)[number];

/** Top translation for one language, enough for a hover tooltip. */
export type TranslationPreview = {
  id: string;
  language: string;
  text: string;
};

/** A text region on one page of an artwork. `pageIndex` is 0-based. */
export type TextRegion = {
  id: string;
  illustId: string;
  pageIndex: number;
  box: NormalizedBox;
  /** Japanese source text drawn in the region. */
  original: string;
  /** Present on remote reads. Null for seeded rows. Mock submissions use `you`. */
  authorId?: string | null;
  /**
   * Top candidate per requested language. Absent when the read did not ask
   * for previews. An empty array means none of those languages has a
   * translation.
   */
  previews?: TranslationPreview[];
};

/** One translation of a region. `language` is a BCP-47 code. */
export type TranslationCandidate = {
  id: string;
  regionId: string;
  language: string;
  text: string;
  upvotes: number;
  downvotes: number;
  /** Wilson score lower bound of the eligible upvote share. */
  score: number;
  authorId: string;
  /** Public name: display name, otherwise username, otherwise `authorId`. */
  authorName: string;
  /** Present on a signed-in remote read, or on a mock read. */
  myVote?: 1 | -1 | null;
};

export type TokenRole = 'target' | 'distractor';

export type Token = {
  surface: string;
  role: TokenRole;
};

export const MODERATION_FLAGS = [
  'long_text',
  'no_translation',
  'duplicate',
] as const;

export type ModerationFlag = (typeof MODERATION_FLAGS)[number];

/** A new region. `original` is required. Translations are submitted separately. */
export type RegionDraft = {
  kind: 'region';
  illustId: string;
  pageIndex: number;
  box: NormalizedBox;
  original: string;
  flags: ModerationFlag[];
};

/** A translation added to an existing region. */
export type CandidateDraft = {
  kind: 'translation';
  illustId: string;
  regionId: string;
  language: string;
  text: string;
  flags: ModerationFlag[];
};

export type TranslationDraft = RegionDraft | CandidateDraft;

/** Fields a region edit may change. At least one is required. */
export type RegionChanges = {
  original?: string;
  box?: NormalizedBox;
};

export type SubmitResult = {
  regionId: string;
  candidateId?: string;
};

export const SUBMIT_ERROR_CODES = [
  'unauthorized',
  'invalid',
  'not_found',
  'unavailable',
  'restricted',
  'forbidden',
] as const;

export type SubmitErrorCode = (typeof SUBMIT_ERROR_CODES)[number];

export type RateResult = {
  counted: boolean;
};

export const RATE_ERROR_CODES = [
  'unauthorized',
  'own_candidate',
  'rate_limited',
  'not_found',
  'unavailable',
] as const;

export type RateErrorCode = (typeof RATE_ERROR_CODES)[number];

export const MODERATION_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'has_translations',
  'not_found',
  'unsupported',
  'invalid',
  'unavailable',
] as const;

export type ModerationErrorCode = (typeof MODERATION_ERROR_CODES)[number];

export const PROFILE_ACTIVITY_LIMIT = 20;

export const PROFILE_ACTIVITY_KINDS = ['region', 'translation'] as const;
export type ProfileActivityKind = (typeof PROFILE_ACTIVITY_KINDS)[number];

export type ProfileActivity = {
  kind: ProfileActivityKind;
  id: string;
  illustId: string;
  regionId: string;
  language?: string;
  text: string;
  createdAt: string | null;
};

export type UserProfile = {
  id: string;
  username: string;
  displayName: string | null;
  role: Role;
  joinedAt: string | null;
  counts: { regions: number; translations: number };
  restriction: { until: string } | null;
  activity: ProfileActivity[];
};

export const DISPLAY_NAME_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'invalid',
  'taken',
  'rate_limited',
  'restricted',
  'unavailable',
] as const;

export type DisplayNameErrorCode = (typeof DISPLAY_NAME_ERROR_CODES)[number];

export type DisplayNameResult = {
  displayName: string | null;
};

export const PROFILE_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'not_found',
  'unavailable',
] as const;

export type ProfileErrorCode = (typeof PROFILE_ERROR_CODES)[number];

export type Result<T, E extends string = string> =
  { ok: true; value: T } | { ok: false; error: E };

export type KnowledgeEntry = {
  text: string;
  seen: number;
  correct: number;
};

/** Placeholder shape until step 13 defines how knowledge is tracked. */
export type UserKnowledge = {
  entries: KnowledgeEntry[];
};
