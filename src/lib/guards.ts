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

export function parseRole(value: unknown): Role {
  return oneOf(ROLES, value) ? value : 'user';
}
