import { parsePostMeta, type PostMeta } from '../../src/lib/posts';
import type { Env } from './env';

export function upsertPostStatement(
  env: Env,
  illustId: string,
  post: PostMeta,
  updatedAt: string,
): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO posts (illust_id, title, artist_name, artist_id, r18, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(illust_id) DO UPDATE SET
       title = excluded.title,
       artist_name = excluded.artist_name,
       artist_id = excluded.artist_id,
       r18 = excluded.r18,
       updated_at = excluded.updated_at`,
  ).bind(
    illustId,
    post.title,
    post.artistName,
    post.artistId,
    post.r18 ? 1 : 0,
    updatedAt,
  );
}

/** `undefined` means the body omitted `post`. `null` means it was present and invalid. */
export function parseOptionalPost(value: unknown): PostMeta | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  return parsePostMeta(value);
}
