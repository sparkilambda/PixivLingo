import type { LanguageCode, VoteValue } from '../lib/storage';
import type { RestrictionKind } from '../lib/types';
import { layoutRegions } from './geometry';
import { isDrawing, openRegionId, overlayDraft } from './interaction';
import type { DrawnRegion } from './overlay/DrawLayer';
import type { OverlayProps } from './overlay/Overlay';
import type { SubmitFormValues } from './overlay/SubmitForm';
import { lockedCandidateIds, viewerOf, type ContentState } from './state';
import { votesFromCandidates } from './votes';

export type OverlayHandlers = {
  onHover: (regionId: string | null) => void;
  onOpen: (regionId: string) => void;
  onClose: () => void;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onStartDraw: () => void;
  onDrawn: (next: DrawnRegion) => void;
  onCancelDraw: () => void;
  onAddTranslation: (regionId: string) => void;
  onCancelSubmit: () => void;
  onSubmit: (values: SubmitFormValues) => void;
  onDeleteRegion: (regionId: string) => void;
  onDeleteCandidate: (candidateId: string) => void;
  onRestrictUser: (
    userId: string,
    kind: RestrictionKind | null,
    candidateId: string,
  ) => void;
};

export function toOverlayProps(
  state: ContentState,
  handlers: OverlayHandlers,
): OverlayProps {
  return {
    regions: layoutRegions(state.regions, state.tracked).map((entry) => ({
      id: entry.region.id,
      box: entry.box,
      original: entry.region.original,
      authorId: entry.region.authorId,
    })),
    ui:
      state.currentMode === 'translation'
        ? 'translation'
        : state.currentMode === 'study'
          ? 'study'
          : 'none',
    languages: state.languages,
    translations: state.translations,
    votes: votesFromCandidates(state.translations, state.pendingVotes),
    lockedCandidateIds: lockedCandidateIds(state),
    panelMessage: state.panelMessage,
    viewer: viewerOf(state),
    openRegionId: openRegionId(state.interaction),
    pages: state.tracked.map((image) => ({
      pageIndex: image.pageIndex,
      box: image.box,
    })),
    drawing: isDrawing(state.interaction),
    draft: overlayDraft(state.interaction),
    submitError: state.submitError,
    submitting: state.submitting,
    ...handlers,
  };
}

export type { LanguageCode };
