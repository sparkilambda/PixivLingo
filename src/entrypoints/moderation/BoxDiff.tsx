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
}: {
  current: NormalizedBox;
  suggested: NormalizedBox;
  aspectRatio?: number | null;
}) {
  const ratio =
    typeof aspectRatio === 'number' && aspectRatio > 0 ? aspectRatio : 1;

  return (
    <div className="moderation-box-diff">
      <div
        className="moderation-box-frame"
        style={{ aspectRatio: String(ratio) }}
        data-testid="box-diff-frame"
      >
        <div
          className="moderation-box moderation-box-current"
          style={boxStyle(current)}
          data-testid="box-diff-current"
        />
        <div
          className="moderation-box moderation-box-suggested"
          style={boxStyle(suggested)}
          data-testid="box-diff-suggested"
        />
      </div>
      <p className="moderation-meta">{boxCaption('Current', current)}</p>
      <p className="moderation-meta">{boxCaption('Suggested', suggested)}</p>
    </div>
  );
}
