import type { Rect } from '../geometry';

export type TooltipProps = {
  box: Rect;
  text: string | null;
  original: string;
};

export function Tooltip({ box, text, original }: TooltipProps) {
  return (
    <div
      className="pixiv-lingo-tooltip pl-surface"
      role="tooltip"
      style={{
        left: box.x,
        top: box.y + box.height,
      }}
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
