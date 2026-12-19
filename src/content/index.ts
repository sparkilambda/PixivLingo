import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { getMode, modeItem, parseMode, type Mode } from '../lib/storage';
import { startPageDetector } from './detector';
import { applyDetectionMarkers, clearDetectionMarkers } from './markers';
import { applyMode, MODE_ATTRIBUTE } from './mode';
import { trackImages } from './tracker';

export async function startContent(ctx: ContentScriptContext): Promise<void> {
  const root = document.documentElement;
  let stopDetector: (() => void) | undefined;
  let stopTracker: (() => void) | undefined;

  const stopPageWork = () => {
    stopTracker?.();
    stopTracker = undefined;
    stopDetector?.();
    stopDetector = undefined;
    clearDetectionMarkers(root);
  };

  const startPageWork = () => {
    if (stopDetector) {
      return;
    }

    stopDetector = startPageDetector(ctx, ({ illustId, images }) => {
      applyDetectionMarkers(root, illustId, images.length);
      stopTracker?.();
      stopTracker = undefined;
      if (images.length > 0) {
        stopTracker = trackImages(ctx, images, () => undefined);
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

  const initial = await getMode();
  if (initial !== 'disabled') {
    syncMode(initial);
  }

  const unwatch = modeItem.watch((value) => {
    syncMode(parseMode(value));
  });

  ctx.onInvalidated(() => {
    unwatch();
    stopPageWork();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
