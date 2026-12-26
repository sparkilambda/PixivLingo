import type { LanguageCode } from '../languages';
import type {
  DisplayNameErrorCode,
  DisplayNameResult,
  ModerationErrorCode,
  ProfileErrorCode,
  RateErrorCode,
  RateResult,
  RestrictionKind,
  Result,
  SubmitErrorCode,
  SubmitResult,
  RegionChanges,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  UserKnowledge,
  UserProfile,
} from '../types';

export type ReadResult<T> = Result<T, 'unavailable'>;

export type SubmitResponse =
  | { ok: true; value: SubmitResult }
  | { ok: false; error: SubmitErrorCode; until?: string };

export type RateResponse = Result<RateResult, RateErrorCode>;

export type ModerationResponse =
  { ok: true } | { ok: false; error: ModerationErrorCode };

export type ProfileResponse = Result<UserProfile, ProfileErrorCode>;

export type DisplayNameResponse =
  | { ok: true; value: DisplayNameResult }
  | { ok: false; error: DisplayNameErrorCode; until?: string };

/**
 * Source of regions, translations, ratings, and knowledge.
 * `getKnowledge` may be a local no-op until step 13.
 */
export interface TranslationProvider {
  getRegions(
    illustId: string,
    languages: readonly LanguageCode[],
  ): Promise<ReadResult<TextRegion[]>>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<ReadResult<TranslationCandidate[]>>;
  submit(draft: TranslationDraft): Promise<SubmitResponse>;
  rate(candidateId: string, value: 1 | -1 | null): Promise<RateResponse>;
  deleteRegion(illustId: string, regionId: string): Promise<ModerationResponse>;
  editRegion(
    illustId: string,
    regionId: string,
    changes: RegionChanges,
  ): Promise<ModerationResponse>;
  deleteCandidate(candidateId: string): Promise<ModerationResponse>;
  restrictUser(
    userId: string,
    kind: RestrictionKind | null,
  ): Promise<ModerationResponse>;
  getProfile(userId: string): Promise<ProfileResponse>;
  setDisplayName(name: string | null): Promise<DisplayNameResponse>;
  getKnowledge(): Promise<UserKnowledge>;
}
