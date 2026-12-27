import { parsePostMeta, type PostMeta } from '../lib/posts';
import {
  readArtworkArtistName,
  readArtworkR18,
  readArtworkTitle,
} from './pixiv';

/** Read title, artist name, and R-18 status from the current artwork DOM. */
export function readPostMeta(doc: Document = document): PostMeta | null {
  return parsePostMeta({
    title: readArtworkTitle(doc),
    artistName: readArtworkArtistName(doc),
    r18: readArtworkR18(doc),
  });
}
