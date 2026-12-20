import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { requestRegions, requestTranslations, sendRate } from '../lib/messages';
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
import type { TextRegion, TranslationCandidate } from '../lib/types';
import { startPageDetector } from './detector';
import { layoutRegions } from './geometry';
import { applyDetectionMarkers, clearDetectionMarkers } from './markers';
import { applyMode, MODE_ATTRIBUTE } from './mode';
import { mountOverlay, type OverlayHandle } from './overlay/mount';
import { trackImages, type TrackedImage } from './tracker';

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
        paint();
      },
      onVote: (candidateId, value) => {
        void applyVote(candidateId, value);
      },
    });
  };

  const unmountOverlay = () => {
    overlayGeneration += 1;
    overlayMount = undefined;
    overlay?.remove();
    overlay = undefined;
  };

  const resetTranslationUi = () => {
    translations = {};
    pendingTranslations = new Set();
    openRegionId = null;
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
