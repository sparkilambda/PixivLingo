export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Size = {
  width: number;
  height: number;
};

export const BOX_TOLERANCE_PX = 0.5;

export function contentBox(rect: Rect, natural: Size, objectFit: string): Rect {
  if (
    objectFit !== 'contain' ||
    natural.width <= 0 ||
    natural.height <= 0 ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return { ...rect };
  }

  const scale = Math.min(
    rect.width / natural.width,
    rect.height / natural.height,
  );
  const width = natural.width * scale;
  const height = natural.height * scale;

  return {
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  };
}

export function boxesDiffer(
  a: Rect,
  b: Rect,
  tolerance = BOX_TOLERANCE_PX,
): boolean {
  return (
    Math.abs(a.x - b.x) > tolerance ||
    Math.abs(a.y - b.y) > tolerance ||
    Math.abs(a.width - b.width) > tolerance ||
    Math.abs(a.height - b.height) > tolerance
  );
}
