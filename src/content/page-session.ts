import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { startPageDetector } from './detector';
import { applyDetectionMarkers, clearDetectionMarkers } from './markers';
import {
  mountOverlay,
  OVERLAY_HOST_NAME,
  type OverlayHandle,
} from './overlay/mount';
import type { ArtworkImage } from './pixiv';
import { trackImages, type TrackedImage } from './tracker';

export type PageSessionHandlers = {
  onArtwork: (illustId: string, images: ArtworkImage[]) => void;
  onLeaveArtwork: () => void;
  onTracked: (tracked: TrackedImage[]) => void;
  onOverlayReady: () => void;
};

export type PageSession = {
  ensureOverlay: () => Promise<OverlayHandle | undefined>;
  overlay: () => OverlayHandle | undefined;
  stop: () => void;
};

export function startPageSession(
  ctx: ContentScriptContext,
  root: HTMLElement,
  handlers: PageSessionHandlers,
): PageSession {
  const abort = new AbortController();
  let overlay: OverlayHandle | undefined;
  let overlayMount: Promise<OverlayHandle | undefined> | undefined;
  let overlayGeneration = 0;
  let stopTracker: (() => void) | undefined;
  let stopped = false;

  const unmountOverlay = () => {
    overlayGeneration += 1;
    overlayMount = undefined;
    overlay?.remove();
    overlay = undefined;
  };

  const overlayHostConnected = () =>
    Boolean(document.querySelector(OVERLAY_HOST_NAME));

  const ensureOverlay = async (): Promise<OverlayHandle | undefined> => {
    if (overlay && overlayHostConnected()) {
      return overlay;
    }
    if (overlay && !overlayHostConnected()) {
      overlay.remove();
      overlay = undefined;
    }
    if (overlayMount) {
      return overlayMount;
    }

    const generation = overlayGeneration;
    overlayMount = (async () => {
      const mounted = await mountOverlay(ctx);
      if (generation !== overlayGeneration || abort.signal.aborted) {
        mounted.remove();
        return undefined;
      }

      overlay = mounted;
      if (!overlayHostConnected()) {
        overlay.remove();
        overlay = undefined;
        const remounted = await mountOverlay(ctx);
        if (generation !== overlayGeneration || abort.signal.aborted) {
          remounted.remove();
          return undefined;
        }
        overlay = remounted;
      }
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

  const stopDetector = startPageDetector(ctx, ({ illustId, images }) => {
    if (stopped || abort.signal.aborted) {
      return;
    }

    applyDetectionMarkers(root, illustId, images.length);
    stopTracker?.();
    stopTracker = undefined;

    if (!illustId) {
      unmountOverlay();
      handlers.onLeaveArtwork();
      return;
    }

    handlers.onTracked([]);
    handlers.onArtwork(illustId, images);
    void ensureOverlay().then((mounted) => {
      if (mounted && !stopped && !abort.signal.aborted) {
        handlers.onOverlayReady();
      }
    });

    if (images.length > 0) {
      stopTracker = trackImages(ctx, images, (next) => {
        if (!stopped && !abort.signal.aborted) {
          handlers.onTracked(next);
        }
      });
    }
  });

  const stop = () => {
    if (stopped) {
      return;
    }
    stopped = true;
    abort.abort();
    stopTracker?.();
    stopTracker = undefined;
    stopDetector();
    unmountOverlay();
    clearDetectionMarkers(root);
  };

  abort.signal.addEventListener('abort', () => {
    stopTracker?.();
  });
  ctx.onInvalidated(stop);

  return {
    ensureOverlay,
    overlay: () => overlay,
    stop,
  };
}
