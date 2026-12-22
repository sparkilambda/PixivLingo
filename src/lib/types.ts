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
  /** Present on a signed-in remote read, or on a mock read. */
  myVote?: 1 | -1 | null;
  /** Present on a moderator remote read. `until` is an ISO time or `permanent`. */
  authorRestriction?: { until: string } | null;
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
] as const;

export type SubmitErrorCode = (typeof SUBMIT_ERROR_CODES)[number];

export class SubmitError extends Error {
  readonly code: SubmitErrorCode;
  readonly until?: string;

  constructor(code: SubmitErrorCode, message?: string, until?: string) {
    super(message ?? code);
    this.name = 'SubmitError';
    this.code = code;
    this.until = until;
  }
}

export function isSubmitError(value: unknown): value is SubmitError {
  return value instanceof SubmitError;
}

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

export class RateError extends Error {
  readonly code: RateErrorCode;

  constructor(code: RateErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'RateError';
    this.code = code;
  }
}

export function isRateError(value: unknown): value is RateError {
  return value instanceof RateError;
}

export const MODERATION_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'has_translations',
  'not_found',
  'unsupported',
  'unavailable',
] as const;

export type ModerationErrorCode = (typeof MODERATION_ERROR_CODES)[number];

export class ModerationError extends Error {
  readonly code: ModerationErrorCode;

  constructor(code: ModerationErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ModerationError';
    this.code = code;
  }
}

export function isModerationError(value: unknown): value is ModerationError {
  return value instanceof ModerationError;
}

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
