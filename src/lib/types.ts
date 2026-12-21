/** A box whose coordinates are fractions of the artwork image, each in 0..1. */
export type NormalizedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** A text region on one page of an artwork. `pageIndex` is 0-based. */
export type TextRegion = {
  id: string;
  illustId: string;
  pageIndex: number;
  box: NormalizedBox;
  /** Japanese source text drawn in the region. */
  original: string;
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

export type SubmitErrorCode =
  'unauthorized' | 'invalid' | 'not_found' | 'unavailable';

export class SubmitError extends Error {
  readonly code: SubmitErrorCode;

  constructor(code: SubmitErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'SubmitError';
    this.code = code;
  }
}

export function isSubmitError(value: unknown): value is SubmitError {
  return value instanceof SubmitError;
}

export type RateResult = {
  counted: boolean;
};

export type RateErrorCode =
  | 'unauthorized'
  | 'own_candidate'
  | 'rate_limited'
  | 'not_found'
  | 'unavailable';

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

export type KnowledgeEntry = {
  text: string;
  seen: number;
  correct: number;
};

/** Placeholder shape until step 13 defines how knowledge is tracked. */
export type UserKnowledge = {
  entries: KnowledgeEntry[];
};
