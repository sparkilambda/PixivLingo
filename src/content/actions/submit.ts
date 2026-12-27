import { computeFlags } from '../../lib/moderation';
import { sendSubmit } from '../../lib/messages/client';
import type { TranslationDraft } from '../../lib/types';
import { overlayDraft } from '../interaction';
import { readPostMeta } from '../post-meta';
import { submitErrorMessage } from '../messages';
import type { SubmitFormValues } from '../overlay/SubmitForm';
import { omitKey, withoutValue } from '../state';
import {
  loadRegions,
  loadTranslations,
  stillOnPage,
  type StateStore,
} from './load';

export async function submitDraft(
  store: StateStore,
  values: SubmitFormValues,
): Promise<void> {
  const state = store.get();
  const illustId = state.currentIllustId;
  const page = state.pageGeneration;
  const draft = overlayDraft(state.interaction);
  if (!illustId || !draft || state.submitting) {
    return;
  }

  let payload: TranslationDraft;
  if (draft.kind === 'region') {
    if (
      state.interaction.kind !== 'region-editor' ||
      state.interaction.target.kind !== 'new' ||
      !state.interaction.draft
    ) {
      return;
    }
    payload = {
      kind: 'region',
      illustId,
      pageIndex: state.interaction.draft.pageIndex,
      box: state.interaction.draft.box,
      original: values.original,
      flags: [],
    };
    payload.flags = computeFlags(payload, {
      regions: state.regions,
      candidates: [],
    });
    const post = readPostMeta();
    if (post) {
      payload.post = post;
    }
  } else {
    const candidates = state.translations[draft.regionId] ?? [];
    payload = {
      kind: 'translation',
      illustId,
      regionId: draft.regionId,
      language: values.language,
      text: values.text,
      flags: [],
    };
    payload.flags = computeFlags(payload, {
      regions: state.regions,
      candidates,
    });
  }

  store.set({
    ...state,
    submitting: true,
    submitError: null,
  });
  const response = await sendSubmit(payload);
  const current = store.get();
  if (!stillOnPage(current, illustId, page)) {
    return;
  }
  if (!response.ok) {
    store.set({
      ...current,
      submitting: false,
      submitError: submitErrorMessage(response.error, response.until),
    });
    return;
  }

  const regionId = response.value.regionId;
  store.set({
    ...current,
    submitting: false,
    translations: omitKey(current.translations, regionId),
    pendingTranslations: withoutValue(current.pendingTranslations, regionId),
    interaction: { kind: 'idle' },
    submitError: null,
  });
  await loadRegions(store, illustId);
  if (!stillOnPage(store.get(), illustId, page)) {
    return;
  }
  await loadTranslations(store, illustId, regionId);
  if (!stillOnPage(store.get(), illustId, page)) {
    return;
  }
  store.set({
    ...store.get(),
    interaction: { kind: 'open', regionId },
  });
}
