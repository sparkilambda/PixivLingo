import { requestRegions, requestTranslations } from '../../lib/messages/client';
import type { ContentState } from '../state';
import { withValue, withoutValue } from '../state';

export type StateStore = {
  get: () => ContentState;
  set: (next: ContentState) => void;
};

export function stillOnPage(
  state: ContentState,
  illustId: string,
  page: number,
): boolean {
  return page === state.pageGeneration && state.currentIllustId === illustId;
}

export async function loadRegions(
  store: StateStore,
  illustId: string,
): Promise<void> {
  const start = store.get();
  const page = start.pageGeneration;
  const generation = start.regionsGeneration + 1;
  store.set({ ...start, regionsGeneration: generation });
  const next = await requestRegions(illustId, start.languages);
  const current = store.get();
  if (
    generation !== current.regionsGeneration ||
    !stillOnPage(current, illustId, page) ||
    !next.ok
  ) {
    return;
  }
  store.set({ ...current, regions: next.value });
}

export async function loadTranslations(
  store: StateStore,
  illustId: string,
  regionId: string,
): Promise<void> {
  const start = store.get();
  if (
    start.currentMode === 'disabled' ||
    !stillOnPage(start, illustId, start.pageGeneration)
  ) {
    return;
  }
  if (start.translations[regionId] || start.pendingTranslations.has(regionId)) {
    return;
  }

  store.set({
    ...start,
    pendingTranslations: withValue(start.pendingTranslations, regionId),
  });
  const page = start.pageGeneration;
  const generation = start.translationsGeneration;
  const next = await requestTranslations(illustId, regionId);
  const current = store.get();
  store.set({
    ...current,
    pendingTranslations: withoutValue(current.pendingTranslations, regionId),
  });
  const cleared = store.get();
  if (
    generation !== cleared.translationsGeneration ||
    !stillOnPage(cleared, illustId, page) ||
    !next.ok
  ) {
    return;
  }
  store.set({
    ...cleared,
    translations: { ...cleared.translations, [regionId]: next.value },
  });
}
