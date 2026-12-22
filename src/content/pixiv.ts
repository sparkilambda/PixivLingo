export type ArtworkImage = {
  element: HTMLImageElement;
  pageIndex: number;
};

const PIXIV_HOST = 'www.pixiv.net';
const PXIMG_HOST = 'i.pximg.net';

// Pixiv language prefixes are two letters, sometimes with a region such as zh-tw.
const ARTWORK_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?artworks\/(\d+)\/?$/i;

// Guess: Pixiv names every artwork file `{illustId}_p{page}`. Login-only works
// insert a 32-character hex token, `{illustId}-{token}_p{page}`. Older
// single-page files omitted `_p0`, so a missing page suffix counts as page 0.
const ARTWORK_FILE =
  /^(\d+)(?:-[0-9a-f]{32})?(?:_p(\d+))?(?:_master1200)?\.[a-z0-9]+$/i;

export function parseArtworkUrl(url: string | URL): string | null {
  let parsed: URL;
  try {
    parsed = typeof url === 'string' ? new URL(url) : url;
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== PIXIV_HOST) {
    return null;
  }

  const match = ARTWORK_PATH.exec(parsed.pathname);
  return match?.[1] ?? null;
}

export function parseArtworkImageUrl(
  src: string,
): { illustId: string; pageIndex: number } | null {
  if (!src) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(src);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== PXIMG_HOST) {
    return null;
  }

  const path = parsed.pathname;
  // Thumbnails are served from `/c/{size}/...` crops. Avatars live under
  // `/user-profile/`. Only the uncropped master and original paths are the
  // artwork pages the overlay will cover.
  const isMaster = path.startsWith('/img-master/');
  const isOriginal = path.startsWith('/img-original/');
  if (!isMaster && !isOriginal) {
    return null;
  }

  const filename = path.slice(path.lastIndexOf('/') + 1);
  if (isMaster && !filename.includes('_master1200.')) {
    return null;
  }

  const match = ARTWORK_FILE.exec(filename);
  if (!match?.[1]) {
    return null;
  }

  return {
    illustId: match[1],
    pageIndex: match[2] === undefined ? 0 : Number(match[2]),
  };
}

function imageSource(image: HTMLImageElement): string {
  return image.currentSrc || image.getAttribute('src') || image.src;
}

export function collectArtworkImages(
  root: ParentNode,
  illustId: string,
): ArtworkImage[] {
  const byPage = new Map<number, ArtworkImage>();

  for (const element of root.querySelectorAll('img')) {
    const parsed = parseArtworkImageUrl(imageSource(element));
    if (!parsed || parsed.illustId !== illustId) {
      continue;
    }
    // Guess: Pixiv's manga reader mounts after the original viewer and covers
    // it, leaving a second copy of page 0 in the DOM. The later copy is the
    // visible one.
    byPage.set(parsed.pageIndex, {
      element,
      pageIndex: parsed.pageIndex,
    });
  }

  return [...byPage.values()].sort((a, b) => a.pageIndex - b.pageIndex);
}
