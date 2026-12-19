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
  score: number;
  authorId: string;
};

export type TokenRole = 'target' | 'distractor';

export type Token = {
  surface: string;
  role: TokenRole;
};

/** A translation the user wants to submit. `regionId` is set when adding to an existing region. */
export type TranslationDraft = {
  illustId: string;
  pageIndex: number;
  box: NormalizedBox;
  language: string;
  text: string;
  regionId?: string;
};

export type KnowledgeEntry = {
  text: string;
  seen: number;
  correct: number;
};

/** Placeholder shape until step 12 defines how knowledge is tracked. */
export type UserKnowledge = {
  entries: KnowledgeEntry[];
};
