import type {
  ModerationFlag,
  NormalizedBox,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
} from './types';

export const LONG_TEXT_LIMIT = 300;

export type ModerationContext = {
  regions: readonly TextRegion[];
  candidates: readonly TranslationCandidate[];
};

export function normalizeSubmittedText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function boxesOverlap(a: NormalizedBox, b: NormalizedBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function submittedTexts(draft: TranslationDraft): string[] {
  if (draft.kind === 'region') {
    const texts = [draft.original];
    if (draft.translation) {
      texts.push(draft.translation.text);
    }
    return texts;
  }
  return [draft.text];
}

function isDuplicate(
  draft: TranslationDraft,
  context: ModerationContext,
): boolean {
  if (draft.kind === 'translation') {
    const needle = normalizeSubmittedText(draft.text);
    return context.candidates.some(
      (candidate) =>
        candidate.regionId === draft.regionId &&
        candidate.language === draft.language &&
        normalizeSubmittedText(candidate.text) === needle,
    );
  }

  const original = normalizeSubmittedText(draft.original);
  return context.regions.some(
    (region) =>
      region.illustId === draft.illustId &&
      region.pageIndex === draft.pageIndex &&
      normalizeSubmittedText(region.original) === original &&
      boxesOverlap(region.box, draft.box),
  );
}

/** Flags the server can store for later moderation. Inputs are trimmed. */
export function computeFlags(
  draft: TranslationDraft,
  context: ModerationContext,
): ModerationFlag[] {
  const flags: ModerationFlag[] = [];

  if (
    submittedTexts(draft).some((text) => text.trim().length > LONG_TEXT_LIMIT)
  ) {
    flags.push('long_text');
  }

  if (draft.kind === 'region' && !draft.translation) {
    flags.push('no_translation');
  }

  if (isDuplicate(draft, context)) {
    flags.push('duplicate');
  }

  return flags;
}
