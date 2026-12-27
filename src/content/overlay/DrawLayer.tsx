import { useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { NormalizedBox } from '../../lib/types';
import {
  MIN_DRAW_PX,
  clampRectToImage,
  moveRect,
  pageAtPoint,
  pixelsToRegion,
  pointInRect,
  rectFromPoints,
  regionToPixels,
  resizeRect,
  RESIZE_HANDLES,
  type PageBox,
  type Rect,
  type ResizeHandle,
} from '../geometry';

export type DrawnRegion = {
  pageIndex: number;
  box: NormalizedBox;
  pixelBox: Rect;
};

export type DrawLayerProps = {
  pages: readonly PageBox[];
  lockedPageIndex?: number;
  box: { pageIndex: number; box: NormalizedBox } | null;
  blockers?: readonly Rect[];
  onChange: (drawn: DrawnRegion) => void;
  onGestureChange: (active: boolean) => void;
  handleRoot?: HTMLElement | null;
};

type Gesture =
  | {
      kind: 'draw';
      pageIndex: number;
      image: Rect;
      x: number;
      y: number;
    }
  | {
      kind: 'move';
      pageIndex: number;
      image: Rect;
      start: Rect;
      x: number;
      y: number;
    }
  | {
      kind: 'resize';
      pageIndex: number;
      image: Rect;
      start: Rect;
      handle: ResizeHandle;
      x: number;
      y: number;
    };

function isResizeHandle(value: string | undefined): value is ResizeHandle {
  return RESIZE_HANDLES.some((handle) => handle === value);
}

function handleFromEvent(
  event: PointerEvent<HTMLDivElement>,
): ResizeHandle | null {
  const path = event.nativeEvent.composedPath();
  for (const node of path) {
    if (!(node instanceof HTMLElement)) {
      continue;
    }
    const handle = node.dataset.handle;
    if (isResizeHandle(handle)) {
      return handle;
    }
  }
  return null;
}

function previewFor(gesture: Gesture, x: number, y: number): Rect {
  if (gesture.kind === 'draw') {
    return clampRectToImage(
      rectFromPoints(gesture.x, gesture.y, x, y),
      gesture.image,
    );
  }
  if (gesture.kind === 'move') {
    return moveRect(gesture.start, x - gesture.x, y - gesture.y, gesture.image);
  }
  return resizeRect(
    gesture.start,
    gesture.handle,
    x - gesture.x,
    y - gesture.y,
    gesture.image,
    MIN_DRAW_PX,
  );
}

function allowedPages(
  pages: readonly PageBox[],
  lockedPageIndex: number | undefined,
): readonly PageBox[] {
  if (lockedPageIndex === undefined) {
    return pages;
  }
  return pages.filter((page) => page.pageIndex === lockedPageIndex);
}

function overlaps(left: Rect, right: Rect): boolean {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}

function captureBox(page: Rect, blockers: readonly Rect[]): Rect | null {
  let box = { ...page };
  for (const blocker of blockers) {
    if (blocker.width < 1 || blocker.height < 1 || !overlaps(box, blocker)) {
      continue;
    }
    if (blocker.y > box.y && blocker.y < box.y + box.height) {
      box = { ...box, height: blocker.y - box.y };
    }
  }
  return box.width >= 1 && box.height >= 1 ? box : null;
}

export function DrawLayer({
  pages,
  lockedPageIndex,
  box,
  blockers = [],
  onChange,
  onGestureChange,
  handleRoot = null,
}: DrawLayerProps) {
  const gestureRef = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<Rect | null>(null);
  const page = box
    ? pages.find((entry) => entry.pageIndex === box.pageIndex)
    : undefined;
  const currentBox = box && page ? regionToPixels(box.box, page.box) : null;
  const shown = preview ?? currentBox;

  const endGesture = () => {
    gestureRef.current = null;
    setPreview(null);
    onGestureChange(false);
  };

  const finish = (endX: number, endY: number) => {
    const gesture = gestureRef.current;
    if (!gesture) {
      return;
    }
    const next = previewFor(gesture, endX, endY);
    endGesture();
    if (next.width < MIN_DRAW_PX || next.height < MIN_DRAW_PX) {
      return;
    }
    onChange({
      pageIndex: gesture.pageIndex,
      box: pixelsToRegion(next, gesture.image),
      pixelBox: next,
    });
  };

  const startResize = (
    event: PointerEvent<HTMLElement>,
    handle: ResizeHandle,
  ) => {
    if (!box || !page || !currentBox) {
      return;
    }
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = {
      kind: 'resize',
      pageIndex: box.pageIndex,
      image: page.box,
      start: currentBox,
      handle,
      x: event.clientX,
      y: event.clientY,
    };
    setPreview(currentBox);
    onGestureChange(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    if (!gesture) {
      return;
    }
    setPreview(previewFor(gesture, event.clientX, event.clientY));
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    finish(event.clientX, event.clientY);
  };

  const onPointerCancel = () => {
    if (!gestureRef.current) {
      return;
    }
    endGesture();
  };

  const handles =
    shown && box
      ? RESIZE_HANDLES.map((handle) => (
          <div
            key={handle}
            className={`pixiv-lingo-handle is-${handle}`}
            data-handle={handle}
            data-testid={`handle-${handle}`}
            style={handleStyle(shown, handle)}
            onPointerDown={(event) => {
              startResize(event, handle);
            }}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />
        ))
      : null;

  return (
    <>
      <div
        className="pixiv-lingo-draw-layer"
        data-testid="draw-layer"
        onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
          const handle = handleFromEvent(event);
          if (handle) {
            startResize(event, handle);
            return;
          }

          if (
            box &&
            page &&
            currentBox &&
            pointInRect(currentBox, event.clientX, event.clientY)
          ) {
            event.currentTarget.setPointerCapture(event.pointerId);
            gestureRef.current = {
              kind: 'move',
              pageIndex: box.pageIndex,
              image: page.box,
              start: currentBox,
              x: event.clientX,
              y: event.clientY,
            };
            setPreview(currentBox);
            onGestureChange(true);
            return;
          }

          const target = pageAtPoint(
            allowedPages(pages, lockedPageIndex),
            event.clientX,
            event.clientY,
          );
          if (!target) {
            return;
          }
          event.currentTarget.setPointerCapture(event.pointerId);
          gestureRef.current = {
            kind: 'draw',
            pageIndex: target.pageIndex,
            image: target.box,
            x: event.clientX,
            y: event.clientY,
          };
          setPreview({
            x: event.clientX,
            y: event.clientY,
            width: 0,
            height: 0,
          });
          onGestureChange(true);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {allowedPages(pages, lockedPageIndex).map((entry) => {
          const capture = captureBox(entry.box, blockers);
          if (!capture) {
            return null;
          }
          return (
            <div
              key={entry.pageIndex}
              className="pixiv-lingo-draw-page"
              style={{
                left: capture.x,
                top: capture.y,
                width: capture.width,
                height: capture.height,
              }}
            />
          );
        })}
        {shown ? (
          <div
            className="pixiv-lingo-draw-preview"
            data-testid="editor-box"
            style={{
              left: shown.x,
              top: shown.y,
              width: shown.width,
              height: shown.height,
            }}
          />
        ) : null}
        {handleRoot ? null : handles}
      </div>
      {handleRoot && handles ? createPortal(handles, handleRoot) : null}
    </>
  );
}

function handleStyle(
  box: Rect,
  handle: ResizeHandle,
): {
  left: number;
  top: number;
} {
  const midX = box.x + box.width / 2;
  const midY = box.y + box.height / 2;
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const point = {
    n: { left: midX, top: box.y },
    s: { left: midX, top: bottom },
    e: { left: right, top: midY },
    w: { left: box.x, top: midY },
    ne: { left: right, top: box.y },
    nw: { left: box.x, top: box.y },
    se: { left: right, top: bottom },
    sw: { left: box.x, top: bottom },
  }[handle];
  return point;
}
