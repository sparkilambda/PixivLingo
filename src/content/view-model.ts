import type { LanguageCode, VoteValue } from '../lib/storage';
import type { ReportReason } from '../lib/types';
import {
  requestCount as countForLanguage,
  shownRequestLanguage,
} from './actions/request';
import { layoutRegions } from './geometry';
import {
  isDrawing,
  openRegionId,
  overlayDraft,
  overlayEditor,
} from './interaction';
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
  onEditorChange: (next: DrawnRegion) => void;
  onCancelDraw: () => void;
  onAddTranslation: (regionId: string) => void;
  onCancelSubmit: () => void;
  onSubmit: (values: SubmitFormValues) => void;
  onSaveEdit: (original: string) => void;
  onDeleteRegion: (regionId: string) => void;
  onEditRegion: (regionId: string) => void;
  onDeleteCandidate: (candidateId: string) => void;
  onOpenProfile: (userId: string) => void;
  onReportCandidate: (
    candidateId: string,
    reason: ReportReason,
    note: string,
  ) => void;
  onSuggestEdit: (regionId: string) => void;
  onSendSuggestion: (original: string, note: string) => void;
  onOpenRequest: () => void;
  onCancelRequest: () => void;
  onSubmitRequest: (language: LanguageCode | null) => void;
};

export function toOverlayProps(
  state: ContentState,
  handlers: OverlayHandlers,
): OverlayProps {
  const draft = overlayDraft(state.interaction);
  return {
    regions: layoutRegions(state.regions, state.tracked).map((entry) => ({
      id: entry.region.id,
      box: entry.box,
      original: entry.region.original,
      authorId: entry.region.authorId,
      previews: entry.region.previews,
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
    editor: overlayEditor(state.interaction),
    draft: draft?.kind === 'translation' ? draft : null,
    submitError: state.submitError,
    submitting: state.submitting,
    requestLanguage: shownRequestLanguage(state.request.data, state.languages),
    requestCount: countForLanguage(
      state.request.data,
      shownRequestLanguage(state.request.data, state.languages),
    ),
    requestMine: state.request.data?.mine ?? null,
    requestFormOpen: state.request.formOpen,
    requestPending: state.request.pending,
    requestMessage: state.request.message,
    ...handlers,
  };
}

export type { LanguageCode };
