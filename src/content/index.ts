import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { requestRegions } from '../lib/messages';
import {
  debugOverlayItem,
  getDebugOverlay,
  getMode,
  modeItem,
  parseDebugOverlay,
  parseMode,
  type Mode,
} from '../lib/storage';
import type { TextRegion } from '../lib/types';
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
  let regions: TextRegion[] = [];
  let tracked: TrackedImage[] = [];
  let debug = false;

  const paint = () => {
    overlay?.update({
      regions: layoutRegions(regions, tracked).map((entry) => ({
        id: entry.region.id,
        box: entry.box,
        original: entry.region.original,
      })),
      debug,
    });
  };

  const unmountOverlay = () => {
    overlayGeneration += 1;
    overlayMount = undefined;
    overlay?.remove();
    overlay = undefined;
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
        unmountOverlay();
        return;
      }

      const idChanged = currentIllustId !== illustId;
      currentIllustId = illustId;
      if (idChanged) {
        regions = [];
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
    applyMode(root, mode);
    if (mode === 'disabled') {
      stopPageWork();
      return;
    }
    startPageWork();
  };

  const [initialMode, initialDebug] = await Promise.all([
    getMode(),
    getDebugOverlay(),
  ]);
  debug = initialDebug;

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

  ctx.onInvalidated(() => {
    unwatchMode();
    unwatchDebug();
    stopPageWork();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
