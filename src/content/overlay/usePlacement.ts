import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { panelPosition, type Rect, type Size } from '../geometry';

export function usePlacement(box: Rect, width?: number) {
  const ref = useRef<HTMLElement | null>(null);
  const [size, setSize] = useState<Size | null>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    const measure = () => {
      const rect = node.getBoundingClientRect();
      setSize({
        width: width ?? rect.width,
        height: rect.height,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        window.removeEventListener('resize', measure);
      };
    }

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [box.height, box.width, box.x, box.y, width]);

  const placed = size ? panelPosition(box, size) : null;
  const style: CSSProperties = placed
    ? width === undefined
      ? { left: placed.left, top: placed.top }
      : placed
    : {
        left: box.x,
        top: box.y + box.height,
        width,
        visibility: 'hidden',
      };

  return { ref, style };
}
