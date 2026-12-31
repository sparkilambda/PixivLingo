import type { Rect } from '../geometry';
import { usePlacement } from './usePlacement';

export type TooltipProps = {
  box: Rect;
  text: string | null;
  original: string;
};

export function Tooltip({ box, text, original }: TooltipProps) {
  const { ref, style } = usePlacement(box);

  return (
    <div
      ref={(node) => {
        ref.current = node;
      }}
      className="popyomi-tooltip popyomi-surface"
      role="tooltip"
      style={style}
    >
      {text === null ? (
        <>
          <p className="popyomi-unavailable">Translation unavailable</p>
          <p className="popyomi-original">{original}</p>
        </>
      ) : (
        <p className="popyomi-tooltip-text">{text}</p>
      )}
    </div>
  );
}
