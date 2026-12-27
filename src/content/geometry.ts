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
export const MIN_DRAW_PX = 8;

export const RESIZE_HANDLES = [
  'n',
  's',
  'e',
  'w',
  'ne',
  'nw',
  'se',
  'sw',
] as const;

export type ResizeHandle = (typeof RESIZE_HANDLES)[number];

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

export function rectFromPoints(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): Rect {
  const x = Math.min(startX, endX);
  const y = Math.min(startY, endY);
  return {
    x,
    y,
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY),
  };
}

export function clampRectToImage(rect: Rect, image: Rect): Rect {
  const left = Math.max(rect.x, image.x);
  const top = Math.max(rect.y, image.y);
  const right = Math.min(rect.x + rect.width, image.x + image.width);
  const bottom = Math.min(rect.y + rect.height, image.y + image.height);
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

/** Move a box, keeping its size and staying inside the image. */
export function moveRect(
  rect: Rect,
  dx: number,
  dy: number,
  image: Rect,
): Rect {
  const width = Math.min(rect.width, image.width);
  const height = Math.min(rect.height, image.height);
  return {
    x: clamp(rect.x + dx, image.x, image.x + image.width - width),
    y: clamp(rect.y + dy, image.y, image.y + image.height - height),
    width,
    height,
  };
}

function handleMoves(
  handle: ResizeHandle,
  edge: 'n' | 's' | 'e' | 'w',
): boolean {
  return handle === edge || handle.includes(edge);
}

/** Resize a box from one handle, clamped to the image and a minimum size. */
export function resizeRect(
  rect: Rect,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  image: Rect,
  minPx = MIN_DRAW_PX,
): Rect {
  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.width;
  let bottom = rect.y + rect.height;

  if (handleMoves(handle, 'w')) {
    left += dx;
  }
  if (handleMoves(handle, 'e')) {
    right += dx;
  }
  if (handleMoves(handle, 'n')) {
    top += dy;
  }
  if (handleMoves(handle, 's')) {
    bottom += dy;
  }

  left = clamp(left, image.x, image.x + image.width);
  right = clamp(right, image.x, image.x + image.width);
  top = clamp(top, image.y, image.y + image.height);
  bottom = clamp(bottom, image.y, image.y + image.height);

  if (right < left) {
    [left, right] = [right, left];
  }
  if (bottom < top) {
    [top, bottom] = [bottom, top];
  }

  if (right - left < minPx) {
    if (handleMoves(handle, 'w')) {
      left = right - minPx;
    } else {
      right = left + minPx;
    }
  }
  if (bottom - top < minPx) {
    if (handleMoves(handle, 'n')) {
      top = bottom - minPx;
    } else {
      bottom = top + minPx;
    }
  }

  left = clamp(left, image.x, image.x + image.width);
  right = clamp(right, image.x, image.x + image.width);
  top = clamp(top, image.y, image.y + image.height);
  bottom = clamp(bottom, image.y, image.y + image.height);

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function pointInRect(rect: Rect, x: number, y: number): boolean {
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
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

/** Place a panel next to a region so it stays inside the viewport. */
export function panelPosition(
  box: Rect,
  size: Size,
  viewport: Size = {
    width: globalThis.innerWidth || size.width,
    height: globalThis.innerHeight || size.height,
  },
): { left: number; top: number; width: number } {
  const pad = PANEL_VIEWPORT_PAD_PX;
  const below = box.y + box.height;
  const above = box.y - size.height;
  const fitsBelow = below + size.height <= viewport.height - pad;
  const fitsAbove = above >= pad;
  let top = below;
  if (!fitsBelow && fitsAbove) {
    top = above;
  } else if (!fitsBelow && !fitsAbove) {
    const roomBelow = viewport.height - below;
    const roomAbove = box.y;
    top = roomBelow >= roomAbove ? below : above;
  }
  top = clamp(top, pad, viewport.height - size.height - pad);

  const leftAligned = box.x;
  const rightAligned = box.x + box.width - size.width;
  const fitsRight = leftAligned + size.width <= viewport.width - pad;
  const left = clamp(
    fitsRight ? leftAligned : rightAligned,
    pad,
    viewport.width - size.width - pad,
  );

  return {
    left,
    top,
    width: size.width,
  };
}

export const PAGE_ACTION_GAP_PX = 8;

/** Place the request cluster immediately left of Pixiv's Like control. */
export function requestAnchorBesideLike(
  like: Rect,
  cluster: Size,
): { x: number; y: number } {
  return {
    x: like.x - PAGE_ACTION_GAP_PX - cluster.width,
    y: like.y + like.height - cluster.height,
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
