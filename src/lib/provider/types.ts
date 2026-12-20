import type {
  SubmitResult,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  UserKnowledge,
} from '../types';

/**
 * Source of regions, translations, ratings, and knowledge.
 * `rate` and `getKnowledge` may be local no-ops until steps 11–12.
 */
export interface TranslationProvider {
  getRegions(illustId: string): Promise<TextRegion[]>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]>;
  submit(draft: TranslationDraft): Promise<SubmitResult>;
  rate(candidateId: string, value: 1 | -1): Promise<void>;
  getKnowledge(): Promise<UserKnowledge>;
}
