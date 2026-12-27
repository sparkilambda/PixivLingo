import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import {
  getLanguages,
  getMode,
  getSession,
  languagesItem,
  modeItem,
  parseMode,
  sessionItem,
  type Mode,
} from '../lib/storage';
import { sendOpenProfile } from '../lib/messages/client';
import type { RegionChanges } from '../lib/types';
import { deleteCandidate, deleteRegion, editRegion } from './actions/moderate';
import { reportCandidate, suggestRegionEdit } from './actions/report';
import { loadRegions, loadTranslations, type StateStore } from './actions/load';
import { loadRequests, submitRequest } from './actions/request';
import { submitDraft } from './actions/submit';
import { applyVote } from './actions/vote';
import { openRegionId } from './interaction';
import { requestSignInMessage } from './messages';
import { applyMode, MODE_ATTRIBUTE } from './mode';
import {
  startListingSession,
  type ListingSession,
} from './listing/listing-session';
import { startPageSession, type PageSession } from './page-session';
import {
  createContentState,
  omitKey,
  resetPage,
  resetTranslationUi,
  viewerOf,
  withoutValue,
} from './state';
import { toOverlayProps, type OverlayHandlers } from './view-model';

export async function startController(
  ctx: ContentScriptContext,
): Promise<void> {
  const root = document.documentElement;
  let state = createContentState();
  let session: PageSession | undefined;
  let listing: ListingSession | undefined;

  const store: StateStore = {
    get: () => state,
    set: (next) => {
      state = next;
      paint();
    },
  };

  const paint = () => {
    session?.overlay()?.update(toOverlayProps(state, handlers));
  };

  const handlers: OverlayHandlers = {
    onHover: (regionId) => {
      if (!regionId || !state.currentIllustId) {
        return;
      }
      const region = state.regions.find((entry) => entry.id === regionId);
      if (region?.previews !== undefined) {
        return;
      }
      void loadTranslations(store, state.currentIllustId, regionId);
    },
    onOpen: (regionId) => {
      store.set({
        ...state,
        interaction: { kind: 'open', regionId },
      });
      if (state.currentIllustId) {
        void loadTranslations(store, state.currentIllustId, regionId);
      }
    },
    onClose: () => {
      const closedRegionId = openRegionId(state.interaction);
      const illustId = state.currentIllustId;
      const stale = closedRegionId
        ? state.staleRegions.has(closedRegionId)
        : false;
      store.set({
        ...state,
        interaction: { kind: 'idle' },
        submitError: null,
        panelMessage: null,
      });
      if (closedRegionId && stale && illustId) {
        store.set({
          ...state,
          staleRegions: withoutValue(state.staleRegions, closedRegionId),
          translations: omitKey(state.translations, closedRegionId),
          pendingTranslations: withoutValue(
            state.pendingTranslations,
            closedRegionId,
          ),
        });
        void loadTranslations(store, illustId, closedRegionId);
      }
    },
    onVote: (candidateId, value) => {
      void applyVote(store, candidateId, value);
    },
    onStartDraw: () => {
      store.set({
        ...state,
        interaction: {
          kind: 'region-editor',
          target: { kind: 'new' },
          draft: null,
        },
        submitError: null,
        request: { ...state.request, formOpen: false, message: null },
      });
    },
    onEditorChange: (next) => {
      if (state.interaction.kind !== 'region-editor') {
        return;
      }
      store.set({
        ...state,
        interaction: {
          ...state.interaction,
          draft: { pageIndex: next.pageIndex, box: next.box },
        },
        submitError: null,
      });
    },
    onCancelDraw: () => {
      const interaction = state.interaction;
      store.set({
        ...state,
        interaction:
          interaction.kind === 'region-editor' &&
          (interaction.target.kind === 'edit' ||
            interaction.target.kind === 'suggest')
            ? { kind: 'open', regionId: interaction.target.regionId }
            : { kind: 'idle' },
        submitError: null,
      });
    },
    onAddTranslation: (regionId) => {
      store.set({
        ...state,
        interaction: { kind: 'translation-draft', regionId },
        submitError: null,
      });
    },
    onCancelSubmit: () => {
      const interaction = state.interaction;
      store.set({
        ...state,
        interaction:
          interaction.kind === 'translation-draft'
            ? { kind: 'open', regionId: interaction.regionId }
            : { kind: 'idle' },
        submitError: null,
      });
    },
    onSubmit: (values) => {
      void submitDraft(store, values);
    },
    onSaveEdit: (original) => {
      const interaction = state.interaction;
      if (interaction.kind !== 'region-editor' || !interaction.draft) {
        return;
      }
      const target = interaction.target;
      if (target.kind !== 'edit') {
        return;
      }
      const region = state.regions.find(
        (entry) => entry.id === target.regionId,
      );
      if (!region) {
        return;
      }
      const changes: RegionChanges = {};
      if (original !== region.original) {
        changes.original = original;
      }
      if (
        interaction.draft.box.x !== region.box.x ||
        interaction.draft.box.y !== region.box.y ||
        interaction.draft.box.width !== region.box.width ||
        interaction.draft.box.height !== region.box.height
      ) {
        changes.box = interaction.draft.box;
      }
      if (changes.original === undefined && changes.box === undefined) {
        return;
      }
      void editRegion(store, target.regionId, changes);
    },
    onDeleteRegion: (regionId) => {
      void deleteRegion(store, regionId);
    },
    onEditRegion: (regionId) => {
      const region = state.regions.find((entry) => entry.id === regionId);
      if (!region) {
        return;
      }
      store.set({
        ...state,
        interaction: {
          kind: 'region-editor',
          target: { kind: 'edit', regionId },
          draft: { pageIndex: region.pageIndex, box: region.box },
        },
        submitError: null,
        panelMessage: null,
      });
      if (state.currentIllustId && state.translations[regionId] === undefined) {
        void loadTranslations(store, state.currentIllustId, regionId);
      }
    },
    onDeleteCandidate: (candidateId) => {
      void deleteCandidate(store, candidateId);
    },
    onOpenProfile: (userId) => {
      void sendOpenProfile(userId);
    },
    onReportCandidate: (candidateId, reason, note) => {
      void reportCandidate(store, candidateId, reason, note);
    },
    onSuggestEdit: (regionId) => {
      const region = state.regions.find((entry) => entry.id === regionId);
      if (!region) {
        return;
      }
      store.set({
        ...state,
        interaction: {
          kind: 'region-editor',
          target: { kind: 'suggest', regionId },
          draft: { pageIndex: region.pageIndex, box: region.box },
        },
        submitError: null,
        panelMessage: null,
      });
      if (state.currentIllustId && state.translations[regionId] === undefined) {
        void loadTranslations(store, state.currentIllustId, regionId);
      }
    },
    onOpenRequest: () => {
      const viewer = viewerOf(state);
      if (viewer.source === 'remote' && viewer.userId === null) {
        store.set({
          ...state,
          request: {
            ...state.request,
            formOpen: false,
            message: requestSignInMessage(),
          },
        });
        return;
      }
      store.set({
        ...state,
        request: { ...state.request, formOpen: true, message: null },
      });
    },
    onCancelRequest: () => {
      store.set({
        ...state,
        request: { ...state.request, formOpen: false, message: null },
      });
    },
    onSubmitRequest: (language) => {
      void submitRequest(store, language);
    },
    onSendSuggestion: (original, note) => {
      const interaction = state.interaction;
      if (interaction.kind !== 'region-editor' || !interaction.draft) {
        return;
      }
      const target = interaction.target;
      if (target.kind !== 'suggest') {
        return;
      }
      const region = state.regions.find(
        (entry) => entry.id === target.regionId,
      );
      if (!region) {
        return;
      }
      const changes: RegionChanges = {};
      if (original !== region.original) {
        changes.original = original;
      }
      if (
        interaction.draft.box.x !== region.box.x ||
        interaction.draft.box.y !== region.box.y ||
        interaction.draft.box.width !== region.box.width ||
        interaction.draft.box.height !== region.box.height
      ) {
        changes.box = interaction.draft.box;
      }
      if (changes.original === undefined && changes.box === undefined) {
        return;
      }
      void suggestRegionEdit(store, target.regionId, changes, note);
    },
  };

  const stopPageWork = () => {
    listing?.stop();
    listing = undefined;
    session?.stop();
    session = undefined;
    store.set(resetPage(state));
  };

  const startPageWork = () => {
    if (!listing) {
      listing = startListingSession(ctx, state.languages);
    }
    if (session) {
      return;
    }

    session = startPageSession(ctx, root, {
      onArtwork: (illustId) => {
        const idChanged = state.currentIllustId !== illustId;
        if (idChanged) {
          store.set({
            ...resetPage(state),
            currentIllustId: illustId,
            currentMode: state.currentMode,
            languages: state.languages,
            sessionUserId: state.sessionUserId,
            sessionRole: state.sessionRole,
          });
          void loadRegions(store, illustId);
          void loadRequests(store, illustId);
        } else {
          store.set({ ...state, currentIllustId: illustId });
        }
        void session?.ensureOverlay().then(() => {
          paint();
        });
      },
      onLeaveArtwork: () => {
        store.set({
          ...resetPage(state),
          currentMode: state.currentMode,
          languages: state.languages,
          sessionUserId: state.sessionUserId,
          sessionRole: state.sessionRole,
        });
      },
      onTracked: (tracked) => {
        store.set({ ...state, tracked });
      },
      onOverlayReady: () => {
        paint();
      },
    });
  };

  const syncMode = (mode: Mode) => {
    applyMode(root, mode);
    if (mode === 'disabled') {
      store.set({ ...state, currentMode: mode });
      stopPageWork();
      return;
    }
    store.set({
      ...resetTranslationUi(state),
      currentMode: mode,
    });
    startPageWork();
    paint();
  };

  const [initialMode, initialLanguages, initialSession] = await Promise.all([
    getMode(),
    getLanguages(),
    getSession(),
  ]);
  state = {
    ...state,
    languages: initialLanguages,
    sessionUserId: initialSession?.userId ?? null,
    sessionRole: initialSession?.role ?? 'user',
    currentMode: initialMode,
  };

  if (initialMode !== 'disabled') {
    syncMode(initialMode);
  }

  const unwatchMode = modeItem.watch((value) => {
    syncMode(parseMode(value));
  });
  const unwatchLanguages = languagesItem.watch(() => {
    void getLanguages().then((next) => {
      const current = store.get();
      store.set({ ...current, languages: next });
      listing?.update(next);
      if (current.currentIllustId && current.currentMode !== 'disabled') {
        void loadRegions(store, current.currentIllustId);
      }
    });
  });
  const unwatchSession = sessionItem.watch(() => {
    void getSession().then((next) => {
      const current = store.get();
      store.set({
        ...current,
        sessionUserId: next?.userId ?? null,
        sessionRole: next?.role ?? 'user',
      });
      if (current.currentIllustId && current.currentMode !== 'disabled') {
        void loadRequests(store, current.currentIllustId);
      }
    });
  });
  ctx.onInvalidated(() => {
    unwatchMode();
    unwatchLanguages();
    unwatchSession();
    stopPageWork();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
