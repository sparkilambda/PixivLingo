import type {
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  UserKnowledge,
} from '../types';

/**
 * Source of regions, translations, ratings, and knowledge.
 * `submit`, `rate`, and `getKnowledge` may be local no-ops until steps 10–12.
 */
export interface TranslationProvider {
  getRegions(illustId: string): Promise<TextRegion[]>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]>;
  submit(draft: TranslationDraft): Promise<void>;
  rate(candidateId: string, value: 1 | -1): Promise<void>;
  getKnowledge(): Promise<UserKnowledge>;
}
