import type { Role } from './types';
import { ROLES } from './types';
import type { NormalizedBox } from './types';
import type { Session } from './storage';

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

export function parseSession(value: unknown): Session | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.token !== 'string' ||
    value.token.length === 0 ||
    typeof value.userId !== 'string' ||
    value.userId.length === 0 ||
    typeof value.username !== 'string' ||
    value.username.length === 0 ||
    typeof value.email !== 'string' ||
    value.email.length === 0 ||
    typeof value.expiresAt !== 'string' ||
    value.expiresAt.length === 0
  ) {
    return null;
  }

  return {
    token: value.token,
    userId: value.userId,
    username: value.username,
    email: value.email,
    expiresAt: value.expiresAt,
    role: parseRole(value.role),
  };
}
