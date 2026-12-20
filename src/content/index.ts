import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { computeFlags } from '../lib/moderation';
import {
  requestRegions,
  requestTranslations,
  sendRate,
  sendSubmit,
} from '../lib/messages';
import {
  debugOverlayItem,
  getDebugOverlay,
  getLanguages,
  getMode,
  getVotes,
  languagesItem,
  modeItem,
  parseDebugOverlay,
  parseMode,
  providerSourceItem,
  votesItem,
  type LanguageCode,
  type Mode,
  type VoteValue,
  type Votes,
} from '../lib/storage';
import type {
  SubmitErrorCode,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
} from '../lib/types';
import { startPageDetector } from './detector';
import { layoutRegions } from './geometry';
import { applyDetectionMarkers, clearDetectionMarkers } from './markers';
import { applyMode, MODE_ATTRIBUTE } from './mode';
import { mountOverlay, type OverlayHandle } from './overlay/mount';
import type { DrawnRegion } from './overlay/DrawLayer';
import type { OverlayDraft } from './overlay/Overlay';
import type { SubmitFormValues } from './overlay/SubmitForm';
import { trackImages, type TrackedImage } from './tracker';

function submitErrorMessage(code: SubmitErrorCode): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to submit.';
  }
  if (code === 'invalid') {
    return 'The submission is invalid.';
  }
  return 'Could not submit. Try again.';
}

export async function startContent(ctx: ContentScriptContext): Promise<void> {
  const root = document.documentElement;
  let stopDetector: (() => void) | undefined;
  let stopTracker: (() => void) | undefined;
  let overlay: OverlayHandle | undefined;
  let overlayMount: Promise<OverlayHandle | undefined> | undefined;
  let overlayGeneration = 0;
  let fetchGeneration = 0;
  let currentIllustId: string | null = null;
  let currentMode: Mode = 'disabled';
  let regions: TextRegion[] = [];
  let tracked: TrackedImage[] = [];
  let debug = false;
  let languages: LanguageCode[] = [];
  let votes: Votes = {};
  let translations: Record<string, TranslationCandidate[] | undefined> = {};
  let pendingTranslations = new Set<string>();
  let openRegionId: string | null = null;
  let drawing = false;
  let drawn: DrawnRegion | null = null;
  let draft: OverlayDraft | null = null;
  let submitError: string | null = null;
  let submitting = false;

  const paint = () => {
    overlay?.update({
      regions: layoutRegions(regions, tracked).map((entry) => ({
        id: entry.region.id,
        box: entry.box,
        original: entry.region.original,
      })),
      debug,
      ui:
        currentMode === 'translation'
          ? 'translation'
          : currentMode === 'study'
            ? 'study'
            : 'none',
      languages,
      translations,
      votes,
      openRegionId,
      pages: tracked.map((image) => ({
        pageIndex: image.pageIndex,
        box: image.box,
      })),
      drawing,
      draft,
      submitError,
      submitting,
      onHover: (regionId) => {
        if (regionId) {
          void loadTranslations(regionId);
        }
      },
      onOpen: (regionId) => {
        openRegionId = regionId;
        void loadTranslations(regionId);
        paint();
      },
      onClose: () => {
        openRegionId = null;
        draft = null;
        submitError = null;
        paint();
      },
      onVote: (candidateId, value) => {
        void applyVote(candidateId, value);
      },
      onStartDraw: () => {
        drawing = true;
        drawn = null;
        draft = null;
        submitError = null;
        openRegionId = null;
        paint();
      },
      onDrawn: (next) => {
        drawing = false;
        drawn = next;
        draft = {
          kind: 'region',
          pageIndex: next.pageIndex,
          box: next.pixelBox,
        };
        submitError = null;
        paint();
      },
      onCancelDraw: () => {
        drawing = false;
        drawn = null;
        draft = null;
        submitError = null;
        paint();
      },
      onAddTranslation: (regionId) => {
        draft = { kind: 'translation', regionId };
        submitError = null;
        paint();
      },
      onCancelSubmit: () => {
        draft = null;
        drawn = null;
        submitError = null;
        paint();
      },
      onSubmit: (values) => {
        void submitDraft(values);
      },
    });
  };

  const unmountOverlay = () => {
    overlayGeneration += 1;
    overlayMount = undefined;
    overlay?.remove();
    overlay = undefined;
  };

  const resetSubmitUi = () => {
    drawing = false;
    drawn = null;
    draft = null;
    submitError = null;
    submitting = false;
  };

  const resetTranslationUi = () => {
    translations = {};
    pendingTranslations = new Set();
    openRegionId = null;
    resetSubmitUi();
  };

  const ensureOverlay = async () => {
    if (overlay) {
      return overlay;
    }
    if (overlayMount) {
      return overlayMount;
    }

    const generation = overlayGeneration;
    overlayMount = (async () => {
      const mounted = await mountOverlay(ctx);
      if (generation !== overlayGeneration) {
        mounted.remove();
        return undefined;
      }

      overlay = mounted;
      paint();
      return overlay;
    })();

    try {
      return await overlayMount;
    } finally {
      if (generation === overlayGeneration) {
        overlayMount = undefined;
      }
    }
  };

  const stopPageWork = () => {
    fetchGeneration += 1;
    currentIllustId = null;
    regions = [];
    tracked = [];
    resetTranslationUi();
    stopTracker?.();
    stopTracker = undefined;
    stopDetector?.();
    stopDetector = undefined;
    unmountOverlay();
    clearDetectionMarkers(root);
  };

  const loadRegions = async (illustId: string) => {
    const generation = ++fetchGeneration;
    const next = await requestRegions(illustId);
    if (generation !== fetchGeneration || currentIllustId !== illustId) {
      return;
    }
    regions = next;
    paint();
  };

  const loadTranslations = async (regionId: string) => {
    const illustId = currentIllustId;
    if (!illustId || currentMode === 'disabled') {
      return;
    }
    if (translations[regionId] || pendingTranslations.has(regionId)) {
      return;
    }

    pendingTranslations.add(regionId);
    const generation = fetchGeneration;
    const next = await requestTranslations(illustId, regionId);
    pendingTranslations.delete(regionId);
    if (generation !== fetchGeneration || currentIllustId !== illustId) {
      return;
    }
    translations = { ...translations, [regionId]: next };
    paint();
  };

  const applyVote = async (candidateId: string, value: VoteValue | null) => {
    const next = { ...votes };
    if (value === null) {
      delete next[candidateId];
    } else {
      next[candidateId] = value;
    }
    votes = next;
    paint();
    await votesItem.setValue(next);
    if (value !== null) {
      await sendRate(candidateId, value);
    }
  };

  const submitDraft = async (values: SubmitFormValues) => {
    const illustId = currentIllustId;
    if (!illustId || !draft || submitting) {
      return;
    }

    let payload: TranslationDraft;
    if (draft.kind === 'region') {
      if (!drawn) {
        return;
      }
      payload = {
        kind: 'region',
        illustId,
        pageIndex: drawn.pageIndex,
        box: drawn.box,
        original: values.original,
        flags: [],
      };
      if (values.text.length > 0) {
        payload.translation = { language: values.language, text: values.text };
      }
      payload.flags = computeFlags(payload, {
        regions,
        candidates: [],
      });
    } else {
      const candidates = translations[draft.regionId] ?? [];
      payload = {
        kind: 'translation',
        illustId,
        regionId: draft.regionId,
        language: values.language,
        text: values.text,
        flags: [],
      };
      payload.flags = computeFlags(payload, { regions, candidates });
    }

    submitting = true;
    submitError = null;
    paint();
    const response = await sendSubmit(payload);
    submitting = false;
    if (!response.ok) {
      submitError = submitErrorMessage(response.error);
      paint();
      return;
    }

    const regionId = response.value.regionId;
    delete translations[regionId];
    pendingTranslations.delete(regionId);
    draft = null;
    drawn = null;
    drawing = false;
    submitError = null;
    await loadRegions(illustId);
    await loadTranslations(regionId);
    openRegionId = regionId;
    paint();
  };

  const startPageWork = () => {
    if (stopDetector) {
      return;
    }

    stopDetector = startPageDetector(ctx, ({ illustId, images }) => {
      applyDetectionMarkers(root, illustId, images.length);
      stopTracker?.();
      stopTracker = undefined;
      tracked = [];

      if (!illustId) {
        currentIllustId = null;
        fetchGeneration += 1;
        regions = [];
        resetTranslationUi();
        unmountOverlay();
        return;
      }

      const idChanged = currentIllustId !== illustId;
      currentIllustId = illustId;
      if (idChanged) {
        regions = [];
        resetTranslationUi();
        void loadRegions(illustId);
      }

      void ensureOverlay();

      if (images.length > 0) {
        stopTracker = trackImages(ctx, images, (next) => {
          tracked = next;
          paint();
        });
      } else {
        paint();
      }
    });
  };

  const syncMode = (mode: Mode) => {
    currentMode = mode;
    applyMode(root, mode);
    if (mode === 'disabled') {
      stopPageWork();
      return;
    }
    resetTranslationUi();
    startPageWork();
    paint();
  };

  const [initialMode, initialDebug, initialLanguages, initialVotes] =
    await Promise.all([
      getMode(),
      getDebugOverlay(),
      getLanguages(),
      getVotes(),
    ]);
  debug = initialDebug;
  languages = initialLanguages;
  votes = initialVotes;
  currentMode = initialMode;

  if (initialMode !== 'disabled') {
    syncMode(initialMode);
  }

  const unwatchMode = modeItem.watch((value) => {
    syncMode(parseMode(value));
  });
  const unwatchDebug = debugOverlayItem.watch((value) => {
    debug = parseDebugOverlay(value);
    paint();
  });
  const unwatchLanguages = languagesItem.watch(() => {
    void getLanguages().then((next) => {
      languages = next;
      paint();
    });
  });
  const unwatchVotes = votesItem.watch(() => {
    void getVotes().then((next) => {
      votes = next;
      paint();
    });
  });
  const unwatchProvider = providerSourceItem.watch(() => {
    const illustId = currentIllustId;
    if (!illustId || currentMode === 'disabled') {
      return;
    }
    resetTranslationUi();
    void loadRegions(illustId);
  });

  ctx.onInvalidated(() => {
    unwatchMode();
    unwatchDebug();
    unwatchLanguages();
    unwatchVotes();
    unwatchProvider();
    stopPageWork();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
