import { useRef, useState, type PointerEvent } from 'react';
import {
  pageAtPoint,
  pixelsToRegion,
  type PageBox,
  type Rect,
} from '../geometry';
import type { NormalizedBox } from '../../lib/types';

export const MIN_DRAW_PX = 8;

export type DrawnRegion = {
  pageIndex: number;
  box: NormalizedBox;
  pixelBox: Rect;
};

export type DrawLayerProps = {
  pages: readonly PageBox[];
  onDrawn: (drawn: DrawnRegion) => void;
};

function rectFromPoints(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): Rect {
  const x = Math.min(startX, endX);
  const y = Math.min(startY, endY);
  return {
    x,
    y,
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY),
  };
}

function clampRectToImage(rect: Rect, image: Rect): Rect {
  const left = Math.max(rect.x, image.x);
  const top = Math.max(rect.y, image.y);
  const right = Math.min(rect.x + rect.width, image.x + image.width);
  const bottom = Math.min(rect.y + rect.height, image.y + image.height);
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function DrawLayer({ pages, onDrawn }: DrawLayerProps) {
  const startRef = useRef<{
    pageIndex: number;
    image: Rect;
    x: number;
    y: number;
  } | null>(null);
  const [preview, setPreview] = useState<Rect | null>(null);

  const finish = (endX: number, endY: number) => {
    const start = startRef.current;
    startRef.current = null;
    setPreview(null);
    if (!start) {
      return;
    }

    const drawn = clampRectToImage(
      rectFromPoints(start.x, start.y, endX, endY),
      start.image,
    );
    if (drawn.width < MIN_DRAW_PX || drawn.height < MIN_DRAW_PX) {
      return;
    }

    onDrawn({
      pageIndex: start.pageIndex,
      box: pixelsToRegion(drawn, start.image),
      pixelBox: drawn,
    });
  };

  return (
    <div
      className="pixiv-lingo-draw-layer"
      data-testid="draw-layer"
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        const page = pageAtPoint(pages, event.clientX, event.clientY);
        if (!page) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        startRef.current = {
          pageIndex: page.pageIndex,
          image: page.box,
          x: event.clientX,
          y: event.clientY,
        };
        setPreview({
          x: event.clientX,
          y: event.clientY,
          width: 0,
          height: 0,
        });
      }}
      onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
        const start = startRef.current;
        if (!start) {
          return;
        }
        setPreview(
          clampRectToImage(
            rectFromPoints(start.x, start.y, event.clientX, event.clientY),
            start.image,
          ),
        );
      }}
      onPointerUp={(event: PointerEvent<HTMLDivElement>) => {
        finish(event.clientX, event.clientY);
      }}
      onPointerCancel={() => {
        startRef.current = null;
        setPreview(null);
      }}
    >
      {preview ? (
        <div
          className="pixiv-lingo-draw-preview"
          style={{
            left: preview.x,
            top: preview.y,
            width: preview.width,
            height: preview.height,
          }}
        />
      ) : null}
    </div>
  );
}
