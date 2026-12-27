import type { ProviderSource } from './build-flags';
import type { Role, TextRegion, TranslationCandidate } from './types';

export const MOCK_AUTHOR_ID = 'you';

export type Viewer = {
  userId: string | null;
  role: Role;
  source: ProviderSource;
};

export function isOwnAuthor(
  authorId: string | null | undefined,
  viewer: Viewer,
): boolean {
  if (authorId === MOCK_AUTHOR_ID) {
    return true;
  }
  return viewer.userId !== null && authorId === viewer.userId;
}

export function canModerate(viewer: Viewer): boolean {
  return viewer.role === 'moderator' && viewer.source === 'remote';
}

export function canEditRegion(
  region: Pick<TextRegion, 'authorId'>,
  candidates: readonly TranslationCandidate[],
  viewer: Viewer,
): boolean {
  if (canModerate(viewer)) {
    return true;
  }
  return isOwnAuthor(region.authorId, viewer) && candidates.length === 0;
}

export function canDeleteCandidate(
  candidate: TranslationCandidate,
  viewer: Viewer,
): boolean {
  return isOwnAuthor(candidate.authorId, viewer) || canModerate(viewer);
}

export function canReportCandidate(
  candidate: TranslationCandidate,
  viewer: Viewer,
): boolean {
  if (canModerate(viewer)) {
    return false;
  }
  return !isOwnAuthor(candidate.authorId, viewer);
}

export function canSuggestRegionEdit(
  region: Pick<TextRegion, 'authorId'>,
  candidates: readonly TranslationCandidate[],
  viewer: Viewer,
): boolean {
  if (canModerate(viewer)) {
    return false;
  }
  return !canEditRegion(region, candidates, viewer);
}

export function canDeleteRegion(
  region: Pick<TextRegion, 'authorId'>,
  candidates: readonly TranslationCandidate[],
  viewer: Viewer,
): boolean {
  if (canModerate(viewer)) {
    return true;
  }
  return isOwnAuthor(region.authorId, viewer) && candidates.length === 0;
}
