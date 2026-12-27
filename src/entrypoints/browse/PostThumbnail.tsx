import { useEffect, useRef, useState } from 'react';
import { loadArtworkPages } from '../../lib/artwork-preview';

export function PostThumbnail({
  illustId,
  pageIndex = 0,
  r18,
}: {
  illustId: string;
  pageIndex?: number;
  r18: boolean;
}) {
  const tileRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = tileRef.current;
    if (!node || r18) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [r18, illustId, pageIndex]);

  useEffect(() => {
    if (!visible || r18) {
      return;
    }
    let cancelled = false;
    void loadArtworkPages(illustId).then((pages) => {
      if (cancelled) {
        return;
      }
      const next = pages?.[pageIndex]?.thumbnailUrl ?? null;
      if (!next) {
        setFailed(true);
        setUrl(null);
        return;
      }
      setFailed(false);
      setUrl(next);
    });
    return () => {
      cancelled = true;
    };
  }, [r18, illustId, pageIndex, visible]);

  if (r18) {
    return (
      <div className="browse-thumb-placeholder" data-testid="r18-placeholder">
        R-18
      </div>
    );
  }

  return (
    <div ref={tileRef}>
      {url && !failed ? (
        <img
          className="browse-thumb"
          src={url}
          alt=""
          onError={() => {
            setFailed(true);
          }}
        />
      ) : (
        <div className="browse-thumb-placeholder">
          {failed ? 'No preview' : ''}
        </div>
      )}
    </div>
  );
}
