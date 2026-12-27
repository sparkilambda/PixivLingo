import { parsePostMeta, type PostMeta } from '../lib/posts';
import { readArtworkArtist, readArtworkR18, readArtworkTitle } from './pixiv';

/** Read title, artist, and R-18 status from the current artwork DOM. */
export function readPostMeta(doc: Document = document): PostMeta | null {
  const artist = readArtworkArtist(doc);
  return parsePostMeta({
    title: readArtworkTitle(doc),
    artistName: artist?.name ?? null,
    artistId: artist?.id ?? null,
    r18: readArtworkR18(doc),
  });
}
