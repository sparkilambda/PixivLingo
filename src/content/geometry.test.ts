import { describe, expect, it } from 'vitest';
import type { TextRegion } from '../lib/types';
import {
  boxesDiffer,
  clampRectToImage,
  contentBox,
  layoutRegions,
  MIN_DRAW_PX,
  moveRect,
  pageAtPoint,
  requestAnchorBesideLike,
  panelPosition,
  pixelsToRegion,
  rectFromPoints,
  regionToPixels,
  resizeRect,
  type Rect,
} from './geometry';

const rect: Rect = { x: 10, y: 20, width: 200, height: 100 };

describe('contentBox', () => {
  it('returns the element rectangle for object-fit fill', () => {
    expect(contentBox(rect, { width: 400, height: 400 }, 'fill')).toEqual(rect);
  });

  it('letterboxes a contain image inside the element rectangle', () => {
    expect(contentBox(rect, { width: 100, height: 100 }, 'contain')).toEqual({
      x: 60,
      y: 20,
      width: 100,
      height: 100,
    });
  });

  it('falls back to the element rectangle when natural size is zero', () => {
    expect(contentBox(rect, { width: 0, height: 0 }, 'contain')).toEqual(rect);
  });
});

describe('boxesDiffer', () => {
  it('treats boxes within the tolerance as the same', () => {
    expect(
      boxesDiffer(rect, { x: 10.4, y: 20.4, width: 200.4, height: 100.4 }),
    ).toBe(false);
  });

  it('detects a change beyond the tolerance', () => {
    expect(boxesDiffer(rect, { x: 11, y: 20, width: 200, height: 100 })).toBe(
      true,
    );
  });
});

describe('regionToPixels', () => {
  it('maps a normalized box onto the image rectangle', () => {
    expect(
      regionToPixels({ x: 0.1, y: 0.2, width: 0.4, height: 0.5 }, rect),
    ).toEqual({
      x: 30,
      y: 40,
      width: 80,
      height: 50,
    });
  });

  it('clamps values outside 0..1', () => {
    expect(
      regionToPixels({ x: -0.2, y: 1.4, width: 1.5, height: -0.1 }, rect),
    ).toEqual({
      x: 10,
      y: 120,
      width: 200,
      height: 0,
    });
  });

  it('returns an empty rectangle when the image has no size', () => {
    expect(
      regionToPixels(
        { x: 0.1, y: 0.2, width: 0.4, height: 0.5 },
        { x: 10, y: 20, width: 0, height: 100 },
      ),
    ).toEqual({ x: 10, y: 20, width: 0, height: 0 });
  });
});

const regionOnPage = (
  id: string,
  pageIndex: number,
  box: TextRegion['box'],
): TextRegion => ({
  id,
  illustId: '111',
  pageIndex,
  box,
  original: 'テスト',
});

describe('pixelsToRegion', () => {
  it('round-trips a normalized box through regionToPixels', () => {
    const normalized = { x: 0.1, y: 0.2, width: 0.4, height: 0.5 };
    expect(pixelsToRegion(regionToPixels(normalized, rect), rect)).toEqual(
      normalized,
    );
  });

  it('clamps a rectangle that leaves the image', () => {
    expect(pixelsToRegion({ x: 0, y: 0, width: 40, height: 40 }, rect)).toEqual(
      {
        x: 0,
        y: 0,
        width: 0.15,
        height: 0.2,
      },
    );
  });

  it('returns an empty box when the image has no size', () => {
    expect(
      pixelsToRegion(rect, { x: 10, y: 20, width: 0, height: 100 }),
    ).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});

describe('pageAtPoint', () => {
  const pages = [
    { pageIndex: 0, box: rect },
    { pageIndex: 1, box: { x: 10, y: 200, width: 200, height: 100 } },
  ];

  it('returns the page whose box contains the point', () => {
    expect(pageAtPoint(pages, 20, 30)?.pageIndex).toBe(0);
    expect(pageAtPoint(pages, 20, 210)?.pageIndex).toBe(1);
  });

  it('returns undefined when the point is outside every page', () => {
    expect(pageAtPoint(pages, 0, 0)).toBeUndefined();
  });
});

describe('layoutRegions', () => {
  const page0: Rect = { x: 10, y: 20, width: 200, height: 100 };
  const page2: Rect = { x: 10, y: 400, width: 200, height: 100 };

  it('places each region on the tracked image for its page', () => {
    const laidOut = layoutRegions(
      [
        regionOnPage('r1', 0, { x: 0.1, y: 0.2, width: 0.4, height: 0.5 }),
        regionOnPage('r3', 2, { x: 0, y: 0, width: 0.5, height: 0.5 }),
      ],
      [
        { pageIndex: 0, box: page0 },
        { pageIndex: 2, box: page2 },
      ],
    );

    expect(laidOut).toEqual([
      {
        region: regionOnPage('r1', 0, {
          x: 0.1,
          y: 0.2,
          width: 0.4,
          height: 0.5,
        }),
        box: { x: 30, y: 40, width: 80, height: 50 },
      },
      {
        region: regionOnPage('r3', 2, {
          x: 0,
          y: 0,
          width: 0.5,
          height: 0.5,
        }),
        box: { x: 10, y: 400, width: 100, height: 50 },
      },
    ]);
  });

  it('skips a region whose page image is not tracked yet', () => {
    const laidOut = layoutRegions(
      [
        regionOnPage('r1', 0, { x: 0.1, y: 0.2, width: 0.4, height: 0.5 }),
        regionOnPage('r3', 2, { x: 0, y: 0, width: 0.5, height: 0.5 }),
      ],
      [{ pageIndex: 0, box: page0 }],
    );

    expect(laidOut.map((entry) => entry.region.id)).toEqual(['r1']);
  });
});

describe('panelPosition', () => {
  const size = { width: 280, height: 120 };
  const viewport = { width: 400, height: 400 };

  it('places the panel below and to the right of the region when it fits', () => {
    expect(
      panelPosition({ x: 10, y: 20, width: 80, height: 40 }, size, viewport),
    ).toEqual({
      left: 10,
      top: 60,
      width: 280,
    });
  });

  it('flips the panel above the region when there is no room below', () => {
    expect(
      panelPosition({ x: 10, y: 300, width: 80, height: 40 }, size, viewport),
    ).toEqual({
      left: 10,
      top: 180,
      width: 280,
    });
  });

  it('aligns the panel to the right edge when it does not fit to the right', () => {
    expect(
      panelPosition({ x: 300, y: 20, width: 80, height: 40 }, size, viewport),
    ).toEqual({
      left: 100,
      top: 60,
      width: 280,
    });
  });

  it('flips the panel above and to the left when both edges overflow', () => {
    expect(
      panelPosition({ x: 300, y: 300, width: 80, height: 40 }, size, viewport),
    ).toEqual({
      left: 100,
      top: 180,
      width: 280,
    });
  });

  it('clamps the panel when it fits on neither side', () => {
    expect(
      panelPosition(
        { x: 10, y: 20, width: 80, height: 40 },
        { width: 280, height: 380 },
        viewport,
      ),
    ).toEqual({
      left: 10,
      top: 12,
      width: 280,
    });
  });
});

describe('request anchors', () => {
  it('places the request cluster immediately left of Like', () => {
    expect(
      requestAnchorBesideLike(
        { x: 634, y: 434, width: 44, height: 32 },
        { width: 200, height: 32 },
      ),
    ).toEqual({ x: 426, y: 434 });
    expect(
      requestAnchorBesideLike(
        { x: 634, y: 434, width: 44, height: 32 },
        { width: 240, height: 160 },
      ),
    ).toEqual({ x: 386, y: 306 });
  });
});

describe('editor geometry', () => {
  const image = { x: 0, y: 0, width: 100, height: 100 };

  it('builds a rectangle from two drag points', () => {
    expect(rectFromPoints(40, 80, 10, 20)).toEqual({
      x: 10,
      y: 20,
      width: 30,
      height: 60,
    });
  });

  it('clamps a drawn rectangle to the image', () => {
    expect(
      clampRectToImage({ x: -10, y: 10, width: 50, height: 40 }, image),
    ).toEqual({ x: 0, y: 10, width: 40, height: 40 });
  });

  it('moves a box and keeps it inside the image', () => {
    expect(
      moveRect({ x: 10, y: 10, width: 20, height: 20 }, 90, -20, image),
    ).toEqual({ x: 80, y: 0, width: 20, height: 20 });
  });

  it('resizes from a corner and stops at the minimum size', () => {
    expect(
      resizeRect({ x: 10, y: 10, width: 40, height: 40 }, 'se', 10, 10, image),
    ).toEqual({ x: 10, y: 10, width: 50, height: 50 });
    expect(
      resizeRect(
        { x: 10, y: 10, width: 40, height: 40 },
        'nw',
        35,
        35,
        image,
        MIN_DRAW_PX,
      ),
    ).toEqual({
      x: 42,
      y: 42,
      width: MIN_DRAW_PX,
      height: MIN_DRAW_PX,
    });
  });
});
