import { useState } from 'react';
import type { NormalizedBox } from '../../lib/types';
import { formatPercent } from './format';

function boxStyle(box: NormalizedBox): {
  left: string;
  top: string;
  width: string;
  height: string;
} {
  return {
    left: `${box.x * 100}%`,
    top: `${box.y * 100}%`,
    width: `${box.width * 100}%`,
    height: `${box.height * 100}%`,
  };
}

function boxCaption(label: string, box: NormalizedBox): string {
  return `${label}: x ${formatPercent(box.x)}, y ${formatPercent(box.y)}, width ${formatPercent(box.width)}, height ${formatPercent(box.height)}`;
}

export function BoxDiff({
  current,
  suggested,
  aspectRatio,
  imageUrl,
}: {
  current: NormalizedBox;
  suggested?: NormalizedBox | null;
  aspectRatio?: number | null;
  imageUrl?: string | null;
}) {
  const [loadedRatio, setLoadedRatio] = useState<number | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const ratio =
    loadedRatio ??
    (typeof aspectRatio === 'number' && aspectRatio > 0 ? aspectRatio : 1);
  const showImage = Boolean(imageUrl) && !imageFailed;

  return (
    <div className="moderation-box-diff">
      <div
        className="moderation-box-frame"
        style={{ aspectRatio: String(ratio) }}
        data-testid="box-diff-frame"
      >
        {showImage && imageUrl ? (
          <img
            className="moderation-box-image"
            src={imageUrl}
            alt=""
            data-testid="box-diff-image"
            onLoad={(event) => {
              const image = event.currentTarget;
              if (image.naturalWidth > 0 && image.naturalHeight > 0) {
                setLoadedRatio(image.naturalWidth / image.naturalHeight);
              }
            }}
            onError={() => {
              setImageFailed(true);
            }}
          />
        ) : null}
        <div
          className="moderation-box moderation-box-current"
          style={boxStyle(current)}
          data-testid="box-diff-current"
        />
        {suggested ? (
          <div
            className="moderation-box moderation-box-suggested"
            style={boxStyle(suggested)}
            data-testid="box-diff-suggested"
          />
        ) : null}
      </div>
      {imageUrl && imageFailed ? (
        <p className="moderation-meta">Could not load the artwork image.</p>
      ) : null}
      <p className="moderation-meta">{boxCaption('Current', current)}</p>
      {suggested ? (
        <p className="moderation-meta">{boxCaption('Suggested', suggested)}</p>
      ) : null}
    </div>
  );
}
