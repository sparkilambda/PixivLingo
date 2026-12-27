import { isRecord } from './guards';
import { parseArtworkImageUrl } from '../content/pixiv';

export type ArtworkPagePreview = {
  imageUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
};

const ILLUST_ID = /^\d+$/;

export function artworkPagesUrl(illustId: string): string | null {
  if (!ILLUST_ID.test(illustId)) {
    return null;
  }
  return `https://www.pixiv.net/ajax/illust/${illustId}/pages?lang=en`;
}

function pximgUrl(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'i.pximg.net') {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function parsePage(
  value: unknown,
  illustId: string,
): ArtworkPagePreview | null {
  if (!isRecord(value) || !isRecord(value.urls)) {
    return null;
  }
  if (typeof value.urls.regular !== 'string') {
    return null;
  }
  const parsed = parseArtworkImageUrl(value.urls.regular);
  if (!parsed || parsed.illustId !== illustId) {
    return null;
  }
  const thumbnailUrl = pximgUrl(value.urls.small) ?? value.urls.regular;
  if (
    typeof value.width !== 'number' ||
    typeof value.height !== 'number' ||
    !Number.isFinite(value.width) ||
    !Number.isFinite(value.height) ||
    value.width <= 0 ||
    value.height <= 0
  ) {
    return null;
  }
  return {
    imageUrl: value.urls.regular,
    thumbnailUrl,
    width: value.width,
    height: value.height,
  };
}

const pageCache = new Map<string, Promise<ArtworkPagePreview[] | null>>();

export function loadArtworkPages(
  illustId: string,
): Promise<ArtworkPagePreview[] | null> {
  const cached = pageCache.get(illustId);
  if (cached) {
    return cached;
  }
  const pending = fetchArtworkPages(illustId);
  pageCache.set(illustId, pending);
  return pending;
}

export function parseArtworkPages(
  value: unknown,
  illustId: string,
): ArtworkPagePreview[] | null {
  if (!isRecord(value) || value.error !== false || !Array.isArray(value.body)) {
    return null;
  }
  const pages: ArtworkPagePreview[] = [];
  for (const entry of value.body) {
    const page = parsePage(entry, illustId);
    if (!page) {
      return null;
    }
    pages.push(page);
  }
  return pages;
}

export async function fetchArtworkPages(
  illustId: string,
): Promise<ArtworkPagePreview[] | null> {
  const url = artworkPagesUrl(illustId);
  if (!url) {
    return null;
  }
  try {
    const response = await fetch(url, { credentials: 'omit' });
    if (!response.ok) {
      return null;
    }
    const payload: unknown = await response.json();
    return parseArtworkPages(payload, illustId);
  } catch {
    return null;
  }
}
