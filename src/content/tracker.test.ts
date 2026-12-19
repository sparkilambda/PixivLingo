import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtworkImage } from './pixiv';
import { trackImages, type TrackedImage } from './tracker';

function stubRect(
  element: HTMLElement,
  rect: { x: number; y: number; width: number; height: number },
): void {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    top: rect.y,
    left: rect.x,
    bottom: rect.y + rect.height,
    right: rect.x + rect.width,
    toJSON: () => rect,
  });
}

describe('image tracker', () => {
  let ctx: ContentScriptContext;
  let image: HTMLImageElement;
  let artwork: ArtworkImage;
  let changes: TrackedImage[][];
  let stop: () => void;

  beforeEach(() => {
    ctx = new ContentScriptContext('content');
    image = document.createElement('img');
    document.body.append(image);
    stubRect(image, { x: 10, y: 20, width: 200, height: 100 });
    artwork = { element: image, pageIndex: 0 };
    changes = [];
    stop = trackImages(ctx, [artwork], (tracked) => {
      changes.push(tracked);
    });
  });

  afterEach(() => {
    stop();
    ctx.notifyInvalidated();
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('reports the initial content box', () => {
    expect(changes).toHaveLength(1);
    expect(changes[0]?.[0]?.box).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 100,
    });
  });

  it('reports a new box after resize', async () => {
    stubRect(image, { x: 10, y: 20, width: 300, height: 150 });
    window.dispatchEvent(new Event('resize'));

    await vi.waitFor(() => {
      expect(changes.at(-1)?.[0]?.box.width).toBe(300);
    });
  });

  it('reports a new box after scroll', async () => {
    stubRect(image, { x: 10, y: 80, width: 200, height: 100 });
    window.dispatchEvent(new Event('scroll'));

    await vi.waitFor(() => {
      expect(changes.at(-1)?.[0]?.box.y).toBe(80);
    });
  });

  it('reports a new box after the image loads', async () => {
    stubRect(image, { x: 12, y: 24, width: 220, height: 110 });
    image.dispatchEvent(new Event('load'));

    await vi.waitFor(() => {
      expect(changes.at(-1)?.[0]?.box).toEqual({
        x: 12,
        y: 24,
        width: 220,
        height: 110,
      });
    });
  });
});
