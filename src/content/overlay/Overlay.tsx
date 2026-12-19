import type { Rect } from '../geometry';

export type OverlayRegion = {
  id: string;
  box: Rect;
};

export type OverlayProps = {
  regions: OverlayRegion[];
  debug: boolean;
};

export function Overlay({ regions, debug }: OverlayProps) {
  return (
    <div className="pixiv-lingo-layer" data-debug={debug ? 'true' : 'false'}>
      {regions.map((region) => (
        <div
          key={region.id}
          className={
            debug ? 'pixiv-lingo-region is-debug' : 'pixiv-lingo-region'
          }
          data-region-id={region.id}
          style={{
            left: region.box.x,
            top: region.box.y,
            width: region.box.width,
            height: region.box.height,
          }}
        >
          {debug ? (
            <span className="pixiv-lingo-region-id">{region.id}</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
