import type { RegionChanges } from '../../lib/types';
import {
  sendDeleteCandidate,
  sendDeleteRegion,
  sendEditRegion,
} from '../../lib/messages/client';
import { openRegionId } from '../interaction';
import { moderationErrorMessage } from '../messages';
import { omitKey, withoutValue } from '../state';
import {
  loadRegions,
  loadTranslations,
  stillOnPage,
  type StateStore,
} from './load';

async function reloadRegion(
  store: StateStore,
  illustId: string,
  regionId: string,
): Promise<void> {
  const state = store.get();
  store.set({
    ...state,
    translations: omitKey(state.translations, regionId),
    pendingTranslations: withoutValue(state.pendingTranslations, regionId),
  });
  await loadTranslations(store, illustId, regionId);
}

export async function deleteRegion(
  store: StateStore,
  regionId: string,
): Promise<void> {
  const state = store.get();
  const illustId = state.currentIllustId;
  const page = state.pageGeneration;
  if (!illustId) {
    return;
  }
  store.set({ ...state, panelMessage: null });
  const response = await sendDeleteRegion(illustId, regionId);
  const current = store.get();
  if (!stillOnPage(current, illustId, page)) {
    return;
  }
  if (!response.ok) {
    store.set({
      ...current,
      panelMessage: {
        targetId: 'region',
        tone: 'error',
        text: moderationErrorMessage(response.error),
      },
    });
    return;
  }
  store.set({
    ...current,
    interaction: { kind: 'idle' },
    translations: omitKey(current.translations, regionId),
    pendingTranslations: withoutValue(current.pendingTranslations, regionId),
  });
  await loadRegions(store, illustId);
}

export async function editRegion(
  store: StateStore,
  regionId: string,
  changes: RegionChanges,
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
  const response = await sendEditRegion(illustId, regionId, changes);
  const current = store.get();
  if (!stillOnPage(current, illustId, page)) {
    return;
  }
  if (!response.ok) {
    store.set({
      ...current,
      submitting: false,
      submitError: moderationErrorMessage(response.error, 'edit'),
    });
    return;
  }
  store.set({
    ...current,
    submitting: false,
    submitError: null,
  });
  await loadRegions(store, illustId);
  if (!stillOnPage(store.get(), illustId, page)) {
    return;
  }
  store.set({
    ...store.get(),
    interaction: { kind: 'open', regionId },
  });
}

export async function deleteCandidate(
  store: StateStore,
  candidateId: string,
): Promise<void> {
  const state = store.get();
  const illustId = state.currentIllustId;
  const regionId = openRegionId(state.interaction);
  const page = state.pageGeneration;
  if (!illustId || !regionId) {
    return;
  }
  store.set({ ...state, panelMessage: null });
  const response = await sendDeleteCandidate(candidateId);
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
        text: moderationErrorMessage(response.error),
      },
    });
    return;
  }
  await reloadRegion(store, illustId, regionId);
}
