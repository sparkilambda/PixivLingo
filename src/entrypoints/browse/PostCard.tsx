import type { ReactNode } from 'react';
import type { PostMeta } from '../../lib/posts';
import { PostThumbnail } from './PostThumbnail';

export function artworkHref(illustId: string): string {
  return `https://www.pixiv.net/en/artworks/${illustId}`;
}

export function PostCard({
  illustId,
  post,
  pageIndex = 0,
  showR18,
  children,
}: {
  illustId: string;
  post: PostMeta | null;
  pageIndex?: number;
  showR18: boolean;
  children?: ReactNode;
}) {
  const title = post?.title ?? `Artwork ${illustId}`;
  return (
    <li className="browse-card">
      <PostThumbnail
        illustId={illustId}
        pageIndex={pageIndex}
        r18={post?.r18 === true}
        showR18={showR18}
      />
      <div>
        <h2>
          <a href={artworkHref(illustId)} target="_blank" rel="noreferrer">
            {title}
          </a>
          {post?.r18 ? <span className="browse-r18">R-18</span> : null}
        </h2>
        {post ? <p className="browse-meta">{post.artistName}</p> : null}
        {children}
      </div>
    </li>
  );
}
