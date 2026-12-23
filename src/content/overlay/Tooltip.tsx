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
      className="pixiv-lingo-tooltip pl-surface"
      role="tooltip"
      style={style}
    >
      {text === null ? (
        <>
          <p className="pixiv-lingo-unavailable">Translation unavailable</p>
          <p className="pixiv-lingo-original">{original}</p>
        </>
      ) : (
        <p className="pixiv-lingo-tooltip-text">{text}</p>
      )}
    </div>
  );
}
