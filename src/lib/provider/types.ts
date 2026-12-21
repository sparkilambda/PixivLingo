import type {
  RateResult,
  RestrictionKind,
  SubmitResult,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  UserKnowledge,
} from '../types';

/**
 * Source of regions, translations, ratings, and knowledge.
 * `getKnowledge` may be a local no-op until step 13.
 */
export interface TranslationProvider {
  getRegions(illustId: string): Promise<TextRegion[]>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]>;
  submit(draft: TranslationDraft): Promise<SubmitResult>;
  rate(candidateId: string, value: 1 | -1 | null): Promise<RateResult>;
  deleteRegion(illustId: string, regionId: string): Promise<void>;
  deleteCandidate(candidateId: string): Promise<void>;
  restrictUser(userId: string, kind: RestrictionKind | null): Promise<void>;
  getKnowledge(): Promise<UserKnowledge>;
}
