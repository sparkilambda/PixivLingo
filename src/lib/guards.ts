import type { Role } from './types';
import { ROLES } from './types';
import type { NormalizedBox } from './types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function oneOf<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === 'string' && values.some((entry) => entry === value);
}

export function parseNormalizedBox(value: unknown): NormalizedBox | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.x !== 'number' ||
    typeof value.y !== 'number' ||
    typeof value.width !== 'number' ||
    typeof value.height !== 'number'
  ) {
    return null;
  }

  return {
    x: value.x,
    y: value.y,
    width: value.width,
    height: value.height,
  };
}

/** A finite box with positive size that stays inside 0..1. */
export function parseBoxInRange(value: unknown): NormalizedBox | null {
  const box = parseNormalizedBox(value);
  if (!box) {
    return null;
  }

  const { x, y, width, height } = box;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return null;
  }
  if (width <= 0 || height <= 0) {
    return null;
  }
  if (x < 0 || y < 0 || x + width > 1 || y + height > 1) {
    return null;
  }
  return box;
}

export function parseRole(value: unknown): Role {
  return oneOf(ROLES, value) ? value : 'user';
}
