import { PROVIDER_SOURCE } from '../lib/build-flags';
import { isOwnAuthor, type Viewer } from '../lib/permissions';
import type { LanguageCode, Mode, VoteValue } from '../lib/storage';
import type {
  Role,
  TextRegion,
  TranslationCandidate,
  TranslationRequests,
} from '../lib/types';
import { IDLE_INTERACTION, type OverlayInteraction } from './interaction';
import type { TrackedImage } from './tracker';
import type { PanelMessage } from './overlay/TranslationPanel';

export type RequestUiState = {
  data: TranslationRequests | null;
  formOpen: boolean;
  pending: boolean;
  message: string | null;
};

export const IDLE_REQUEST: RequestUiState = {
  data: null,
  formOpen: false,
  pending: false,
  message: null,
};

export type ContentState = {
  currentMode: Mode;
  languages: LanguageCode[];
  sessionUserId: string | null;
  sessionRole: Role;
  currentIllustId: string | null;
  regions: TextRegion[];
  tracked: TrackedImage[];
  translations: Record<string, TranslationCandidate[] | undefined>;
  pendingTranslations: ReadonlySet<string>;
  pendingVotes: Record<string, VoteValue | null>;
  voteSeq: Record<string, number>;
  staleRegions: ReadonlySet<string>;
  interaction: OverlayInteraction;
  submitError: string | null;
  panelMessage: PanelMessage | null;
  submitting: boolean;
  pageGeneration: number;
  regionsGeneration: number;
  translationsGeneration: number;
  requestsGeneration: number;
  request: RequestUiState;
};

export function createContentState(): ContentState {
  return {
    currentMode: 'disabled',
    languages: [],
    sessionUserId: null,
    sessionRole: 'user',
    currentIllustId: null,
    regions: [],
    tracked: [],
    translations: {},
    pendingTranslations: new Set(),
    pendingVotes: {},
    voteSeq: {},
    staleRegions: new Set(),
    interaction: IDLE_INTERACTION,
    submitError: null,
    panelMessage: null,
    submitting: false,
    pageGeneration: 0,
    regionsGeneration: 0,
    translationsGeneration: 0,
    requestsGeneration: 0,
    request: IDLE_REQUEST,
  };
}

export function viewerOf(state: ContentState): Viewer {
  return {
    userId: state.sessionUserId,
    role: state.sessionRole,
    source: PROVIDER_SOURCE,
  };
}

export function lockedCandidateIds(state: ContentState): string[] {
  const viewer = viewerOf(state);
  return Object.values(state.translations)
    .flatMap((candidates) => candidates ?? [])
    .filter((candidate) => isOwnAuthor(candidate.authorId, viewer))
    .map((candidate) => candidate.id);
}

export function omitKey<T>(
  record: Record<string, T>,
  key: string,
): Record<string, T> {
  if (!(key in record)) {
    return record;
  }
  const next = { ...record };
  delete next[key];
  return next;
}

export function withoutValue(
  values: ReadonlySet<string>,
  key: string,
): Set<string> {
  if (!values.has(key)) {
    return new Set(values);
  }
  const next = new Set(values);
  next.delete(key);
  return next;
}

export function withValue(
  values: ReadonlySet<string>,
  key: string,
): Set<string> {
  if (values.has(key)) {
    return new Set(values);
  }
  const next = new Set(values);
  next.add(key);
  return next;
}

export function resetTranslationUi(state: ContentState): ContentState {
  return {
    ...state,
    translations: {},
    pendingTranslations: new Set(),
    pendingVotes: {},
    voteSeq: {},
    staleRegions: new Set(),
    interaction: IDLE_INTERACTION,
    submitError: null,
    panelMessage: null,
    submitting: false,
  };
}

export function resetPage(state: ContentState): ContentState {
  return {
    ...resetTranslationUi(state),
    currentIllustId: null,
    regions: [],
    tracked: [],
    pageGeneration: state.pageGeneration + 1,
    regionsGeneration: state.regionsGeneration + 1,
    translationsGeneration: state.translationsGeneration + 1,
    requestsGeneration: state.requestsGeneration + 1,
    request: IDLE_REQUEST,
  };
}
