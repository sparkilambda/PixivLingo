import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { boxesDiffer, contentBox, type Rect } from './geometry';
import type { ArtworkImage } from './pixiv';

export type TrackedImage = ArtworkImage & {
  box: Rect;
};

function measure(image: ArtworkImage): TrackedImage {
  const rect = image.element.getBoundingClientRect();
  const objectFit = getComputedStyle(image.element).objectFit || 'fill';

  return {
    ...image,
    box: contentBox(
      { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      {
        width: image.element.naturalWidth,
        height: image.element.naturalHeight,
      },
      objectFit,
    ),
  };
}

function trackedDiffer(
  previous: TrackedImage[],
  next: TrackedImage[],
): boolean {
  return (
    previous.length !== next.length ||
    next.some((image, index) => {
      const before = previous[index];
      return (
        !before ||
        before.element !== image.element ||
        before.pageIndex !== image.pageIndex ||
        boxesDiffer(before.box, image.box)
      );
    })
  );
}

export function trackImages(
  ctx: ContentScriptContext,
  images: ArtworkImage[],
  onChange: (tracked: TrackedImage[]) => void,
): () => void {
  let stopped = false;
  let frame = 0;
  let previous: TrackedImage[] = [];
  const abort = new AbortController();

  const emit = () => {
    if (stopped) {
      return;
    }

    const next = images.map(measure);
    if (previous.length > 0 && !trackedDiffer(previous, next)) {
      return;
    }

    previous = next;
    onChange(next);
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

  window.addEventListener('resize', schedule, { signal: abort.signal });
  window.addEventListener('scroll', schedule, {
    capture: true,
    passive: true,
    signal: abort.signal,
  });

  const resizeObserver = new ResizeObserver(() => {
    schedule();
  });

  for (const image of images) {
    resizeObserver.observe(image.element);
    image.element.addEventListener('load', schedule, { signal: abort.signal });
  }

  emit();

  const stop = () => {
    if (stopped) {
      return;
    }
    stopped = true;
    abort.abort();
    resizeObserver.disconnect();
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  ctx.onInvalidated(stop);
  return stop;
}
