import { describe, expect, it } from 'vitest';
import { boxesDiffer, contentBox, type Rect } from './geometry';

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
