import { useEffect, useState } from 'react';
import {
  fetchArtworkPages,
  type ArtworkPagePreview,
} from '../../lib/artwork-preview';
import type { NormalizedBox } from '../../lib/types';
import { BoxDiff } from './BoxDiff';

const pageCache = new Map<string, Promise<ArtworkPagePreview[] | null>>();

function loadPages(illustId: string): Promise<ArtworkPagePreview[] | null> {
  const cached = pageCache.get(illustId);
  if (cached) {
    return cached;
  }
  const pending = fetchArtworkPages(illustId);
  pageCache.set(illustId, pending);
  return pending;
}

export function RegionPreview({
  illustId,
  pageIndex,
  current,
  suggested,
}: {
  illustId: string;
  pageIndex: number;
  current: NormalizedBox;
  suggested?: NormalizedBox | null;
}) {
  const [page, setPage] = useState<ArtworkPagePreview | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadPages(illustId).then((pages) => {
      if (cancelled) {
        return;
      }
      setPage(pages?.[pageIndex] ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [illustId, pageIndex]);

  return (
    <BoxDiff
      current={current}
      suggested={suggested}
      aspectRatio={page ? page.width / page.height : null}
      imageUrl={page?.imageUrl ?? null}
    />
  );
}
