import { ContentScriptContext } from 'wxt/utils/content-script-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startPageDetector, type PageDetection } from './detector';

const MASTER_P0 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p0_master1200.jpg';
const MASTER_P1 =
  'https://i.pximg.net/img-master/img/2024/01/15/12/34/56/111_p1_master1200.jpg';

function setUrl(url: string): void {
  const happyDOM = (
    window as unknown as { happyDOM: { setURL: (next: string) => void } }
  ).happyDOM;
  happyDOM.setURL(url);
}

describe('page detector', () => {
  let ctx: ContentScriptContext;
  let detections: PageDetection[];
  let stop: () => void;

  beforeEach(() => {
    setUrl('https://www.pixiv.net/en/');
    document.body.replaceChildren();
    ctx = new ContentScriptContext('content');
    detections = [];
    stop = startPageDetector(ctx, (detection) => {
      detections.push(detection);
    });
  });

  afterEach(() => {
    stop();
    ctx.notifyInvalidated();
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('reports no artwork on a non-artwork page', () => {
    expect(detections.at(-1)).toEqual({ illustId: null, images: [] });
  });

  it('detects an artwork after pushState', async () => {
    const image = document.createElement('img');
    image.src = MASTER_P0;
    document.body.append(image);

    history.pushState({}, '', '/en/artworks/111');

    await vi.waitFor(
      () => {
        expect(detections.at(-1)?.illustId).toBe('111');
      },
      { timeout: 2000 },
    );
    expect(detections.at(-1)?.images.map((item) => item.pageIndex)).toEqual([
      0,
    ]);
  });

  it('clears the id after leaving an artwork', async () => {
    setUrl('https://www.pixiv.net/en/artworks/111');
    stop();
    detections = [];
    stop = startPageDetector(ctx, (detection) => {
      detections.push(detection);
    });
    expect(detections.at(-1)?.illustId).toBe('111');

    history.pushState({}, '', '/en/users/1');

    await vi.waitFor(
      () => {
        expect(detections.at(-1)).toEqual({ illustId: null, images: [] });
      },
      { timeout: 2000 },
    );
  });

  it('switches the id after replaceState', async () => {
    setUrl('https://www.pixiv.net/en/artworks/111');
    stop();
    detections = [];
    stop = startPageDetector(ctx, (detection) => {
      detections.push(detection);
    });

    history.replaceState({}, '', '/en/artworks/222');

    await vi.waitFor(() => {
      expect(detections.at(-1)?.illustId).toBe('222');
    });
  });

  it('restores the artwork id on popstate', async () => {
    setUrl('https://www.pixiv.net/en/artworks/111');
    stop();
    detections = [];
    stop = startPageDetector(ctx, (detection) => {
      detections.push(detection);
    });

    history.pushState({}, '', '/en/users/1');
    window.dispatchEvent(new PopStateEvent('popstate'));

    await vi.waitFor(() => {
      expect(detections.at(-1)?.illustId).toBeNull();
    });

    history.replaceState({}, '', '/en/artworks/111');
    window.dispatchEvent(new PopStateEvent('popstate'));

    await vi.waitFor(() => {
      expect(detections.at(-1)?.illustId).toBe('111');
    });
  });

  it('collects images appended after Show all', async () => {
    setUrl('https://www.pixiv.net/en/artworks/111');
    const first = document.createElement('img');
    first.src = MASTER_P0;
    document.body.append(first);

    stop();
    detections = [];
    stop = startPageDetector(ctx, (detection) => {
      detections.push(detection);
    });
    expect(detections.at(-1)?.images).toHaveLength(1);

    const second = document.createElement('img');
    second.src = MASTER_P1;
    document.body.append(second);

    await vi.waitFor(() => {
      expect(detections.at(-1)?.images.map((item) => item.pageIndex)).toEqual([
        0, 1,
      ]);
    });
  });

  it('does not rescan images when the poll sees the same URL', async () => {
    setUrl('https://www.pixiv.net/en/artworks/111');
    const first = document.createElement('img');
    first.src = MASTER_P0;
    document.body.append(first);

    stop();
    detections = [];
    stop = startPageDetector(ctx, (detection) => {
      detections.push(detection);
    });
    expect(detections.at(-1)?.images).toHaveLength(1);

    const query = vi.spyOn(document, 'querySelectorAll');
    await new Promise((resolve) => {
      setTimeout(resolve, 600);
    });
    expect(query).not.toHaveBeenCalled();
  });
});
