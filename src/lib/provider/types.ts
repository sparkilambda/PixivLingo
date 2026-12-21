import type {
  RateResult,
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
  getKnowledge(): Promise<UserKnowledge>;
}
