import { isRecord } from './guards';

export const POST_TITLE_MAX = 200;
export const POST_ARTIST_MAX = 100;
const ARTIST_ID = /^\d{1,20}$/;

/** Title, artist, and R-18 status saved from an artwork page. */
export type PostMeta = {
  title: string;
  artistName: string;
  artistId: string | null;
  r18: boolean;
};

function parseField(value: unknown, max: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  if (text.length < 1 || text.length > max) {
    return null;
  }
  return text;
}

function parseArtistId(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string' || !ARTIST_ID.test(value)) {
    return undefined;
  }
  return value;
}

/** Parse a post payload. Invalid values return null. */
export function parsePostMeta(value: unknown): PostMeta | null {
  if (!isRecord(value) || typeof value.r18 !== 'boolean') {
    return null;
  }
  const title = parseField(value.title, POST_TITLE_MAX);
  const artistName = parseField(value.artistName, POST_ARTIST_MAX);
  const artistId = parseArtistId(value.artistId);
  if (!title || !artistName || artistId === undefined) {
    return null;
  }
  return { title, artistName, artistId, r18: value.r18 };
}
