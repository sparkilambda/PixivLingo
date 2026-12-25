import { compareCandidates } from './ranking';
import type { LanguageCode } from './storage';
import type { TranslationCandidate, TranslationPreview } from './types';

function candidatesInLanguage(
  candidates: readonly TranslationCandidate[],
  language: string,
): TranslationCandidate[] {
  return candidates
    .filter((candidate) => candidate.language === language)
    .sort(compareCandidates);
}

/** Highest-scored candidate in the first listed language that has one. */
export function pickCandidate(
  candidates: readonly TranslationCandidate[],
  languages: readonly LanguageCode[],
): TranslationCandidate | null {
  for (const language of languages) {
    const match = candidatesInLanguage(candidates, language)[0];
    if (match) {
      return match;
    }
  }
  return null;
}

/** Preview in the first listed language that has one. */
export function pickPreview(
  previews: readonly TranslationPreview[],
  languages: readonly LanguageCode[],
): TranslationPreview | null {
  for (const language of languages) {
    const match = previews.find((preview) => preview.language === language);
    if (match) {
      return match;
    }
  }
  return null;
}

/**
 * Remaining candidates: selected languages in priority order, then every other
 * language. Inside each language, Wilson score descending, then fewer
 * downvotes, then id.
 */
export function orderOthers(
  candidates: readonly TranslationCandidate[],
  languages: readonly LanguageCode[],
  shownId: string | null,
): TranslationCandidate[] {
  const remaining = candidates.filter((candidate) => candidate.id !== shownId);
  const ordered: TranslationCandidate[] = [];
  const seen = new Set<string>();

  for (const language of languages) {
    for (const candidate of candidatesInLanguage(remaining, language)) {
      ordered.push(candidate);
      seen.add(candidate.id);
    }
  }

  const restLanguages = [
    ...new Set(
      remaining
        .filter((candidate) => !seen.has(candidate.id))
        .map((candidate) => candidate.language),
    ),
  ].sort((a, b) => a.localeCompare(b));

  for (const language of restLanguages) {
    for (const candidate of candidatesInLanguage(remaining, language)) {
      ordered.push(candidate);
    }
  }

  return ordered;
}
