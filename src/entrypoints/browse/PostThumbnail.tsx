import { useEffect, useRef, useState } from 'react';
import { loadArtworkPages } from '../../lib/artwork-preview';

export function PostThumbnail({
  illustId,
  pageIndex = 0,
  r18,
  showR18,
}: {
  illustId: string;
  pageIndex?: number;
  r18: boolean;
  showR18: boolean;
}) {
  const tileRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const hidden = r18 && !showR18;

  useEffect(() => {
    const node = tileRef.current;
    if (!node || hidden) {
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
  }, [hidden, illustId, pageIndex]);

  useEffect(() => {
    if (!visible || hidden) {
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
  }, [hidden, illustId, pageIndex, visible]);

  if (hidden) {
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
