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

function rectOf(element: Element): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const rect = element.getBoundingClientRect();
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

// Guess: Pixiv centers each artwork page in a column wider than the image.
// The nearest wider ancestor is that viewer. Hashed class names are unstable.
export function artworkViewerBox(image: HTMLImageElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const imageRect = rectOf(image);
  let node = image.parentElement;

  while (node) {
    const rect = rectOf(node);
    if (rect.width > imageRect.width + 8 && rect.x <= imageRect.x + 1) {
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    node = node.parentElement;
  }

  return imageRect;
}

export type ArtworkLikeChrome = {
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  background: string;
  color: string;
};

function isTransparent(color: string): boolean {
  return color === 'transparent' || color === 'rgba(0, 0, 0, 0)';
}

const ACTION_GROUP_GAP_PX = 48;

// Guess: Pixiv puts Like and the other artwork actions on the right of the
// strip under the last page. Like is the leftmost of that group. Labels are
// localized, so this uses position rather than text.
export function findArtworkLikeButton(
  lastImage: HTMLImageElement,
  viewer: { x: number; y: number; width: number; height: number },
): HTMLButtonElement | null {
  const imageRect = rectOf(lastImage);
  const candidates: { button: HTMLButtonElement; x: number; right: number }[] =
    [];

  for (const button of lastImage.ownerDocument.querySelectorAll('button')) {
    const rect = rectOf(button);
    if (rect.width < 8 || rect.height < 8 || rect.height > 40) {
      continue;
    }
    // The Like bar sits under the last page, and Pixiv can stick it over the
    // lower part of a tall image. Keep both placements.
    if (rect.y + rect.height < imageRect.y) {
      continue;
    }
    if (rect.y > imageRect.y + imageRect.height + 80) {
      continue;
    }
    if (rect.x + rect.width < viewer.x || rect.x > viewer.x + viewer.width) {
      continue;
    }
    candidates.push({
      button,
      x: rect.x,
      right: rect.x + rect.width,
    });
  }

  candidates.sort((left, right) => left.x - right.x);
  const last = candidates[candidates.length - 1];
  if (!last) {
    return null;
  }

  let groupStart = candidates.length - 1;
  while (groupStart > 0) {
    const previous = candidates[groupStart - 1];
    const current = candidates[groupStart];
    if (!previous || !current) {
      break;
    }
    if (current.x - previous.right > ACTION_GROUP_GAP_PX) {
      break;
    }
    groupStart -= 1;
  }

  return candidates[groupStart]?.button ?? last.button;
}

export function artworkLikeChrome(
  like: HTMLButtonElement,
  viewer: { x: number; y: number; width: number; height: number },
): ArtworkLikeChrome {
  const color = getComputedStyle(like).color;
  let background = 'transparent';
  let node: HTMLElement | null = like.parentElement;

  while (node) {
    const rect = rectOf(node);
    const fill = getComputedStyle(node).backgroundColor;
    if (rect.width >= viewer.width - 8 && !isTransparent(fill)) {
      background = fill;
      break;
    }
    node = node.parentElement;
  }

  return { box: rectOf(like), background, color };
}

function isHidden(element: HTMLElement): boolean {
  const style = getComputedStyle(element);
  return (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.opacity === '0'
  );
}

/** True when Like is painted inside the viewport, including a stuck bar. */
export function artworkLikeIsShown(like: HTMLButtonElement): boolean {
  const rect = like.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) {
    return false;
  }
  if (
    rect.bottom <= 0 ||
    rect.top >= window.innerHeight ||
    rect.right <= 0 ||
    rect.left >= window.innerWidth
  ) {
    return false;
  }

  let node: HTMLElement | null = like;
  while (node) {
    if (isHidden(node)) {
      return false;
    }
    node = node.parentElement;
  }

  return true;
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
