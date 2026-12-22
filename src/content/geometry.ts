import type { NormalizedBox, TextRegion } from '../lib/types';

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Size = {
  width: number;
  height: number;
};

export type PageBox = {
  pageIndex: number;
  box: Rect;
};

export type LaidOutRegion = {
  region: TextRegion;
  box: Rect;
};

export const BOX_TOLERANCE_PX = 0.5;

export function contentBox(rect: Rect, natural: Size, objectFit: string): Rect {
  if (
    objectFit !== 'contain' ||
    natural.width <= 0 ||
    natural.height <= 0 ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return { ...rect };
  }

  const scale = Math.min(
    rect.width / natural.width,
    rect.height / natural.height,
  );
  const width = natural.width * scale;
  const height = natural.height * scale;

  return {
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  };
}

export function boxesDiffer(
  a: Rect,
  b: Rect,
  tolerance = BOX_TOLERANCE_PX,
): boolean {
  return (
    Math.abs(a.x - b.x) > tolerance ||
    Math.abs(a.y - b.y) > tolerance ||
    Math.abs(a.width - b.width) > tolerance ||
    Math.abs(a.height - b.height) > tolerance
  );
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

function roundCoord(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** Convert a 0..1 box into viewport pixels on the image content box. */
export function regionToPixels(box: NormalizedBox, image: Rect): Rect {
  if (image.width <= 0 || image.height <= 0) {
    return { x: image.x, y: image.y, width: 0, height: 0 };
  }

  const x = clamp01(box.x);
  const y = clamp01(box.y);
  const width = clamp01(box.width);
  const height = clamp01(box.height);

  return {
    x: image.x + x * image.width,
    y: image.y + y * image.height,
    width: width * image.width,
    height: height * image.height,
  };
}

/** Convert a viewport rectangle into a 0..1 box on the image content box. */
export function pixelsToRegion(rect: Rect, image: Rect): NormalizedBox {
  if (image.width <= 0 || image.height <= 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const left = clamp01(
    (Math.min(rect.x, rect.x + rect.width) - image.x) / image.width,
  );
  const top = clamp01(
    (Math.min(rect.y, rect.y + rect.height) - image.y) / image.height,
  );
  const right = clamp01(
    (Math.max(rect.x, rect.x + rect.width) - image.x) / image.width,
  );
  const bottom = clamp01(
    (Math.max(rect.y, rect.y + rect.height) - image.y) / image.height,
  );

  return {
    x: roundCoord(left),
    y: roundCoord(top),
    width: roundCoord(Math.max(0, right - left)),
    height: roundCoord(Math.max(0, bottom - top)),
  };
}

/** The tracked page whose content box contains the point, if any. */
export function pageAtPoint(
  tracked: readonly PageBox[],
  x: number,
  y: number,
): PageBox | undefined {
  return tracked.find(
    (page) =>
      x >= page.box.x &&
      x <= page.box.x + page.box.width &&
      y >= page.box.y &&
      y <= page.box.y + page.box.height,
  );
}

export const PANEL_VIEWPORT_PAD_PX = 8;

/** Place a panel under a region box, clamped to the viewport. */
export function panelPosition(
  box: Rect,
  width: number,
  viewportWidth = globalThis.innerWidth || width,
): { left: number; top: number; width: number } {
  return {
    left: Math.max(
      PANEL_VIEWPORT_PAD_PX,
      Math.min(box.x, viewportWidth - width - PANEL_VIEWPORT_PAD_PX),
    ),
    top: Math.max(PANEL_VIEWPORT_PAD_PX, box.y + box.height),
    width,
  };
}

/** Pair each region with the tracked image for its page. Missing pages are skipped. */
export function layoutRegions(
  regions: readonly TextRegion[],
  tracked: readonly PageBox[],
): LaidOutRegion[] {
  const byPage = new Map(tracked.map((image) => [image.pageIndex, image.box]));
  const laidOut: LaidOutRegion[] = [];

  for (const region of regions) {
    const image = byPage.get(region.pageIndex);
    if (!image) {
      continue;
    }
    laidOut.push({
      region,
      box: regionToPixels(region.box, image),
    });
  }

  return laidOut;
}
