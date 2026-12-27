import type { RegionChanges, ReportDraft, ReportReason } from '../../lib/types';
import { sendCreateReport } from '../../lib/messages/client';
import { openRegionId } from '../interaction';
import { reportErrorMessage } from '../messages';
import { stillOnPage, type StateStore } from './load';

export async function reportCandidate(
  store: StateStore,
  candidateId: string,
  reason: ReportReason,
  note: string,
): Promise<void> {
  const state = store.get();
  const illustId = state.currentIllustId;
  const regionId = openRegionId(state.interaction);
  const page = state.pageGeneration;
  if (!illustId || !regionId) {
    return;
  }
  store.set({ ...state, panelMessage: null });
  const draft: ReportDraft = {
    kind: 'translation',
    candidateId,
    reason,
    ...(note.trim() ? { note: note.trim() } : {}),
  };
  const response = await sendCreateReport(draft);
  const current = store.get();
  if (!stillOnPage(current, illustId, page)) {
    return;
  }
  if (!response.ok) {
    store.set({
      ...current,
      panelMessage: {
        targetId: candidateId,
        tone: 'error',
        text: reportErrorMessage(response.error, response.until),
      },
    });
    return;
  }
  store.set({
    ...current,
    panelMessage: {
      targetId: candidateId,
      tone: 'notice',
      text: 'Report sent.',
    },
  });
}

export async function suggestRegionEdit(
  store: StateStore,
  regionId: string,
  changes: RegionChanges,
  note: string,
): Promise<void> {
  const state = store.get();
  const illustId = state.currentIllustId;
  const page = state.pageGeneration;
  if (!illustId) {
    return;
  }
  store.set({
    ...state,
    submitting: true,
    submitError: null,
    panelMessage: null,
  });
  const draft: ReportDraft = {
    kind: 'region_edit',
    regionId,
    ...(changes.original !== undefined ? { original: changes.original } : {}),
    ...(changes.box !== undefined ? { box: changes.box } : {}),
    ...(note.trim() ? { note: note.trim() } : {}),
  };
  const response = await sendCreateReport(draft);
  const current = store.get();
  if (!stillOnPage(current, illustId, page)) {
    return;
  }
  if (!response.ok) {
    store.set({
      ...current,
      submitting: false,
      submitError: reportErrorMessage(response.error, response.until),
    });
    return;
  }
  store.set({
    ...current,
    submitting: false,
    submitError: null,
    interaction: { kind: 'open', regionId },
    panelMessage: {
      targetId: 'region',
      tone: 'notice',
      text: 'Suggestion sent.',
    },
  });
}
