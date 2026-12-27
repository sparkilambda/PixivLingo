import { requestRequests, sendSetRequest } from '../../lib/messages/client';
import type { LanguageCode } from '../../lib/languages';
import type { TranslationRequests } from '../../lib/types';
import { requestErrorMessage } from '../messages';
import { readPostMeta } from '../post-meta';
import { stillOnPage, type StateStore } from './load';

/** Language the counter shows: the user's request, otherwise the primary language. */
export function shownRequestLanguage(
  data: TranslationRequests | null,
  languages: readonly LanguageCode[],
): LanguageCode {
  return data?.mine ?? languages[0] ?? 'en';
}

export function requestCount(
  data: TranslationRequests | null,
  language: LanguageCode,
): number {
  return data?.counts[language] ?? 0;
}

export async function loadRequests(
  store: StateStore,
  illustId: string,
): Promise<void> {
  const start = store.get();
  const page = start.pageGeneration;
  const generation = start.requestsGeneration + 1;
  store.set({ ...start, requestsGeneration: generation });
  const next = await requestRequests(illustId);
  const current = store.get();
  if (
    generation !== current.requestsGeneration ||
    !stillOnPage(current, illustId, page) ||
    !next.ok
  ) {
    return;
  }
  store.set({
    ...current,
    request: { ...current.request, data: next.value },
  });
}

export async function submitRequest(
  store: StateStore,
  language: LanguageCode | null,
): Promise<void> {
  const start = store.get();
  const illustId = start.currentIllustId;
  const page = start.pageGeneration;
  if (!illustId || start.request.pending) {
    return;
  }

  store.set({
    ...start,
    request: { ...start.request, pending: true, message: null },
  });

  const post = language === null ? undefined : (readPostMeta() ?? undefined);
  const response = await sendSetRequest(illustId, language, post);
  const current = store.get();
  if (!stillOnPage(current, illustId, page)) {
    return;
  }
  if (!response.ok) {
    store.set({
      ...current,
      request: {
        ...current.request,
        pending: false,
        message: requestErrorMessage(response.error),
      },
    });
    return;
  }
  store.set({
    ...current,
    request: {
      data: response.value,
      formOpen: false,
      pending: false,
      message: null,
    },
  });
}
