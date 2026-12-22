import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import {
  collectArtworkImages,
  parseArtworkUrl,
  type ArtworkImage,
} from './pixiv';

export type PageDetection = {
  illustId: string | null;
  images: ArtworkImage[];
};

// Content scripts cannot hook the page's history.pushState. WXT's
// locationchange uses the Navigation API, which does not fire for
// pushState/replaceState. Polling the shared location covers SPA changes.
const URL_POLL_MS = 250;

function sameImages(a: ArtworkImage[], b: ArtworkImage[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (image, index) =>
        image.element === b[index]?.element &&
        image.pageIndex === b[index]?.pageIndex,
    )
  );
}

export function startPageDetector(
  ctx: ContentScriptContext,
  onChange: (detection: PageDetection) => void,
): () => void {
  let stopped = false;
  let currentId: string | null = null;
  let currentImages: ArtworkImage[] = [];
  let frame = 0;
  let started = false;
  let lastHref = location.href;
  const abort = new AbortController();

  const emit = () => {
    if (stopped) {
      return;
    }

    lastHref = location.href;
    const illustId = parseArtworkUrl(location.href);
    const images = illustId ? collectArtworkImages(document, illustId) : [];

    if (
      started &&
      illustId === currentId &&
      sameImages(images, currentImages)
    ) {
      return;
    }

    started = true;
    currentId = illustId;
    currentImages = images;
    onChange({ illustId, images });
  };

  const schedule = () => {
    if (stopped || frame) {
      return;
    }
    frame = ctx.requestAnimationFrame(() => {
      frame = 0;
      emit();
    });
  };

  const onLocation = () => {
    emit();
  };

  const onPoll = () => {
    if (location.href !== lastHref) {
      schedule();
    }
  };

  // Starts WXT's location watcher. The unique event name is cleaned up when
  // the content script is invalidated; `stopped` ignores later events.
  ctx.addEventListener(window, 'wxt:locationchange', onLocation);
  window.addEventListener('popstate', onLocation, { signal: abort.signal });
  const poll = ctx.setInterval(onPoll, URL_POLL_MS);

  const observer = new MutationObserver(() => {
    schedule();
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'srcset'],
  });

  emit();

  const stop = () => {
    if (stopped) {
      return;
    }
    stopped = true;
    abort.abort();
    clearInterval(poll);
    observer.disconnect();
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  ctx.onInvalidated(stop);
  return stop;
}
