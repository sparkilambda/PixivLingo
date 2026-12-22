import type {
  ModerationErrorCode,
  RateErrorCode,
  RateResult,
  RestrictionKind,
  Result,
  SubmitErrorCode,
  SubmitResult,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  UserKnowledge,
} from '../types';

export type ReadResult<T> = Result<T, 'unavailable'>;

export type SubmitResponse =
  | { ok: true; value: SubmitResult }
  | { ok: false; error: SubmitErrorCode; until?: string };

export type RateResponse = Result<RateResult, RateErrorCode>;

export type ModerationResponse =
  { ok: true } | { ok: false; error: ModerationErrorCode };

/**
 * Source of regions, translations, ratings, and knowledge.
 * `getKnowledge` may be a local no-op until step 13.
 */
export interface TranslationProvider {
  getRegions(illustId: string): Promise<ReadResult<TextRegion[]>>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<ReadResult<TranslationCandidate[]>>;
  submit(draft: TranslationDraft): Promise<SubmitResponse>;
  rate(candidateId: string, value: 1 | -1 | null): Promise<RateResponse>;
  deleteRegion(illustId: string, regionId: string): Promise<ModerationResponse>;
  deleteCandidate(candidateId: string): Promise<ModerationResponse>;
  restrictUser(
    userId: string,
    kind: RestrictionKind | null,
  ): Promise<ModerationResponse>;
  getKnowledge(): Promise<UserKnowledge>;
}
