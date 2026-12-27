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

export type ArtworkLikeTarget = {
  element: HTMLButtonElement;
  color: string;
};

const ACTION_GROUP_GAP_PX = 48;

type LikeCandidate = {
  button: HTMLButtonElement | null;
  x: number;
  right: number;
};

function inStickyBar(element: Element): boolean {
  let node: Element | null = element;
  while (node) {
    if (
      node instanceof HTMLElement &&
      getComputedStyle(node).position === 'sticky'
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

function leftmostButtonOfRightmostGroup(
  candidates: LikeCandidate[],
): HTMLButtonElement | null {
  candidates.sort((left, right) => left.x - right.x);
  if (candidates.length === 0) {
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

  for (let index = groupStart; index < candidates.length; index += 1) {
    const button = candidates[index]?.button;
    if (button) {
      return button;
    }
  }

  return null;
}

function compactControl(
  element: Element,
  viewer: { x: number; y: number; width: number; height: number },
): LikeCandidate | null {
  const rect = rectOf(element);
  if (rect.width < 8 || rect.height < 8 || rect.height > 40) {
    return null;
  }
  if (rect.x + rect.width < viewer.x || rect.x > viewer.x + viewer.width) {
    return null;
  }

  return {
    button: element instanceof HTMLButtonElement ? element : null,
    x: rect.x,
    right: rect.x + rect.width,
  };
}

// Guess: Pixiv puts Like and the other artwork actions on the right of the
// strip under the last page. Like is the leftmost of that group. Labels are
// localized, so this uses position rather than text. The strip is sticky, so
// it can sit far below the image once the page has scrolled. After a bookmark,
// Pixiv swaps the heart button for a link, so that link still counts as part
// of the group.
export function findArtworkLikeButton(
  lastImage: HTMLImageElement,
  viewer: { x: number; y: number; width: number; height: number },
): HTMLButtonElement | null {
  const imageRect = rectOf(lastImage);
  const sticky: LikeCandidate[] = [];
  const nearby: LikeCandidate[] = [];

  for (const button of lastImage.ownerDocument.querySelectorAll('button')) {
    const candidate = compactControl(button, viewer);
    if (!candidate) {
      continue;
    }

    if (inStickyBar(button)) {
      sticky.push(candidate);
      continue;
    }

    const rect = rectOf(button);
    // The Like bar sits under the last page, and Pixiv can stick it over the
    // lower part of a tall image. Keep both placements.
    if (rect.y + rect.height < imageRect.y) {
      continue;
    }
    if (rect.y > imageRect.y + imageRect.height + 80) {
      continue;
    }
    nearby.push(candidate);
  }

  for (const link of lastImage.ownerDocument.querySelectorAll('a')) {
    if (!inStickyBar(link)) {
      continue;
    }
    const candidate = compactControl(link, viewer);
    if (candidate) {
      sticky.push(candidate);
    }
  }

  return leftmostButtonOfRightmostGroup(sticky.length > 0 ? sticky : nearby);
}

let cachedLikeImage: HTMLImageElement | null = null;
let cachedLikeButton: HTMLButtonElement | null = null;

export function clearArtworkLikeCache(): void {
  cachedLikeImage = null;
  cachedLikeButton = null;
}

/** Keep the Like node found for this page so scroll paints do not re-search. */
export function artworkLikeButtonFor(
  lastImage: HTMLImageElement,
  viewer: { x: number; y: number; width: number; height: number },
): HTMLButtonElement | null {
  if (
    cachedLikeImage === lastImage &&
    cachedLikeButton?.isConnected &&
    artworkLikeSlot(cachedLikeButton)
  ) {
    return cachedLikeButton;
  }

  cachedLikeImage = lastImage;
  cachedLikeButton = findArtworkLikeButton(lastImage, viewer);
  return cachedLikeButton;
}

export function artworkLikeTarget(like: HTMLButtonElement): ArtworkLikeTarget {
  const bar = like.closest('section') ?? like.parentElement;
  const colorSource = bar instanceof HTMLElement ? bar : like;
  // Like turns blue after it is pressed. The bar keeps the resting text color.
  return { element: like, color: getComputedStyle(colorSource).color };
}

export type ArtworkLikeSlot = {
  bar: HTMLElement;
  anchor: HTMLElement;
  reverse: boolean;
};

function barIsReversed(bar: HTMLElement): boolean {
  return getComputedStyle(bar).flexDirection.includes('reverse');
}

/** Slot the request host so it sits visually left of Like. */
export function artworkLikeSlot(
  like: HTMLButtonElement,
): ArtworkLikeSlot | null {
  const bar = like.closest('section') ?? like.parentElement;
  if (!(bar instanceof HTMLElement)) {
    return null;
  }

  let anchor: HTMLElement = like;
  while (anchor.parentElement && anchor.parentElement !== bar) {
    anchor = anchor.parentElement;
  }

  if (anchor.parentElement !== bar) {
    return null;
  }

  return { bar, anchor, reverse: barIsReversed(bar) };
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

const USER_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/(\d+)\/?$/i;
const R18_TAG_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?tags\/R-18G?(?:\/|$)/i;

function linkPath(href: string, base: string): string | null {
  try {
    return new URL(href, base).pathname;
  } catch {
    return null;
  }
}

/** Guess: Pixiv puts the artwork title in the first `h1` on the artwork page. */
export function readArtworkTitle(doc: Document): string | null {
  const heading = doc.querySelector('h1');
  const text = heading?.textContent?.trim() ?? '';
  return text.length > 0 ? text : null;
}

export type ArtworkArtist = {
  id: string;
  name: string;
};

function artistNameFromLink(link: Element): string {
  const clone = link.cloneNode(true);
  if (!(clone instanceof Element)) {
    return '';
  }
  for (const nested of clone.querySelectorAll('a')) {
    nested.remove();
  }
  return clone.textContent?.trim() ?? '';
}

/**
 * Guess: the logged-in user's name is a `/users/:id` link before the artwork
 * `h1`. The artist is the first `/users/:id` link after that heading that has
 * visible text. Nested request links are dropped so they do not join the name.
 * Avatar-only links are skipped.
 */
export function readArtworkArtist(doc: Document): ArtworkArtist | null {
  const heading = doc.querySelector('h1');
  if (!heading) {
    return null;
  }
  const base = doc.baseURI || 'https://www.pixiv.net/';
  for (const link of doc.querySelectorAll('a[href*="/users/"]')) {
    if (
      heading.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_PRECEDING
    ) {
      continue;
    }
    const href = link.getAttribute('href');
    if (!href) {
      continue;
    }
    const path = linkPath(href, base);
    const match = path ? USER_PATH.exec(path) : null;
    if (!match?.[1]) {
      continue;
    }
    const name = artistNameFromLink(link);
    if (name.length > 0) {
      return { id: match[1], name };
    }
  }
  return null;
}

/** Guess: the artist name is the name from `readArtworkArtist`. */
export function readArtworkArtistName(doc: Document): string | null {
  return readArtworkArtist(doc)?.name ?? null;
}

export type ArtworkThumbnail = {
  illustId: string;
  anchor: HTMLAnchorElement;
  img: HTMLImageElement;
};

function isPximgSrc(src: string): boolean {
  if (!src) {
    return false;
  }
  try {
    const parsed = new URL(src);
    return parsed.protocol === 'https:' && parsed.hostname === PXIMG_HOST;
  } catch {
    return false;
  }
}

/**
 * Guess: listing cards wrap an `i.pximg.net` thumbnail in an artwork link.
 * Title-only links to the same artwork have no image and are skipped.
 * The artwork currently open is skipped so its main image is not tagged.
 */
export function findArtworkThumbnails(
  root: ParentNode,
  excludeId: string | null,
): ArtworkThumbnail[] {
  const found: ArtworkThumbnail[] = [];
  const seen = new Set<HTMLAnchorElement>();
  for (const node of root.querySelectorAll('a[href]')) {
    if (!(node instanceof HTMLAnchorElement) || seen.has(node)) {
      continue;
    }
    const illustId = parseArtworkUrl(node.href);
    if (!illustId || illustId === excludeId) {
      continue;
    }
    const img = [...node.querySelectorAll('img')].find((image) =>
      isPximgSrc(imageSource(image)),
    );
    if (!img) {
      continue;
    }
    seen.add(node);
    found.push({ illustId, anchor: node, img });
  }
  return found;
}

/**
 * Guess: Pixiv positions listing badges on the thumbnail's wrapper. The
 * image's parent is that wrapper when the link contains more than the image.
 */
export function thumbnailTagSlot(
  anchor: HTMLAnchorElement,
  img: HTMLImageElement,
): HTMLElement {
  const parent = img.parentElement;
  if (parent instanceof HTMLElement) {
    return parent;
  }
  return anchor;
}

/** Guess: R-18 and R-18G appear as tag links whose path includes those names. */
export function readArtworkR18(doc: Document): boolean {
  const base = doc.baseURI || 'https://www.pixiv.net/';
  for (const link of doc.querySelectorAll('a[href*="/tags/"]')) {
    const href = link.getAttribute('href');
    if (!href) {
      continue;
    }
    const path = linkPath(href, base);
    if (path && R18_TAG_PATH.test(path)) {
      return true;
    }
  }
  return false;
}
