import { memo } from 'react';
import type { OverlayRegion } from './Overlay';

export type RegionHotspotProps = {
  region: OverlayRegion;
  interactive: boolean;
  drawing: boolean;
  outlined: boolean;
  onHover: (regionId: string | null) => void;
  onOpen: (regionId: string) => void;
};

export const RegionHotspot = memo(function RegionHotspot({
  region,
  interactive,
  drawing,
  outlined,
  onHover,
  onOpen,
}: RegionHotspotProps) {
  const reachable = interactive && !drawing;

  return (
    <div
      className={[
        'pixiv-lingo-region',
        outlined ? 'is-outlined' : '',
        drawing ? 'is-drawing' : '',
        reachable ? 'is-interactive' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-region-id={region.id}
      role={reachable ? 'button' : undefined}
      tabIndex={reachable ? 0 : undefined}
      aria-label={
        reachable
          ? region.original
            ? `Text region: ${region.original}`
            : 'Text region'
          : undefined
      }
      style={{
        left: region.box.x,
        top: region.box.y,
        width: region.box.width,
        height: region.box.height,
      }}
      onMouseEnter={() => {
        onHover(region.id);
      }}
      onMouseLeave={() => {
        onHover(null);
      }}
      onFocus={() => {
        onHover(region.id);
      }}
      onBlur={() => {
        onHover(null);
      }}
      onClick={() => {
        if (!reachable) {
          return;
        }
        onOpen(region.id);
      }}
      onKeyDown={(event) => {
        if (!reachable) {
          return;
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(region.id);
        }
      }}
    />
  );
});
