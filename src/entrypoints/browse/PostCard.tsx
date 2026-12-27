import type { ReactNode } from 'react';
import type { PostMeta } from '../../lib/posts';
import { PostThumbnail } from './PostThumbnail';

export function artworkHref(illustId: string): string {
  return `https://www.pixiv.net/en/artworks/${illustId}`;
}

export function artistHref(artistId: string): string {
  return `https://www.pixiv.net/en/users/${artistId}`;
}

export function PostCard({
  illustId,
  post,
  pageIndex = 0,
  children,
}: {
  illustId: string;
  post: PostMeta | null;
  pageIndex?: number;
  children?: ReactNode;
}) {
  const title = post?.title ?? `Artwork ${illustId}`;
  const artworkUrl = artworkHref(illustId);
  return (
    <li className="browse-card">
      <a
        className="browse-thumb-link"
        href={artworkUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${title}`}
      >
        <PostThumbnail
          illustId={illustId}
          pageIndex={pageIndex}
          r18={post?.r18 === true}
        />
      </a>
      <div>
        <h2>
          <a href={artworkUrl} target="_blank" rel="noreferrer">
            {title}
          </a>
          {post?.r18 ? <span className="browse-r18">R-18</span> : null}
        </h2>
        {post ? (
          <p className="browse-meta">
            {post.artistId ? (
              <a
                href={artistHref(post.artistId)}
                target="_blank"
                rel="noreferrer"
              >
                {post.artistName}
              </a>
            ) : (
              post.artistName
            )}
          </p>
        ) : null}
        {children}
      </div>
    </li>
  );
}
