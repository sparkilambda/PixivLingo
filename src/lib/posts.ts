import { isRecord } from './guards';

export const POST_TITLE_MAX = 200;
export const POST_ARTIST_MAX = 100;

/** Title, artist name, and R-18 status saved from an artwork page. */
export type PostMeta = {
  title: string;
  artistName: string;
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

/** Parse a post payload. Invalid values return null. */
export function parsePostMeta(value: unknown): PostMeta | null {
  if (!isRecord(value) || typeof value.r18 !== 'boolean') {
    return null;
  }
  const title = parseField(value.title, POST_TITLE_MAX);
  const artistName = parseField(value.artistName, POST_ARTIST_MAX);
  if (!title || !artistName) {
    return null;
  }
  return { title, artistName, r18: value.r18 };
}
