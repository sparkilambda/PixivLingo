import { describe, expect, it } from 'vitest';
import { isRecord, oneOf, parseNormalizedBox, parseRole } from './guards';
import { parseSession } from './storage';
import { ROLES } from './types';

describe('isRecord', () => {
  it('accepts a plain object and rejects arrays and null', () => {
    expect(isRecord({ id: '1' })).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
  });
});

describe('oneOf', () => {
  it('accepts a listed string and rejects anything else', () => {
    expect(oneOf(ROLES, 'moderator')).toBe(true);
    expect(oneOf(ROLES, 'admin')).toBe(false);
    expect(oneOf(ROLES, 1)).toBe(false);
  });
});

describe('parseNormalizedBox', () => {
  it('reads a numeric box and rejects a missing side', () => {
    expect(
      parseNormalizedBox({ x: 0.1, y: 0.2, width: 0.3, height: 0.4 }),
    ).toEqual({ x: 0.1, y: 0.2, width: 0.3, height: 0.4 });
    expect(parseNormalizedBox({ x: 0.1, y: 0.2, width: 0.3 })).toBeNull();
  });
});

describe('parseRole', () => {
  it('keeps a known role and reads anything else as user', () => {
    expect(parseRole('moderator')).toBe('moderator');
    expect(parseRole('admin')).toBe('user');
  });
});

describe('parseSession', () => {
  it('reads a complete session and drops a missing username', () => {
    expect(
      parseSession({
        token: 'abc',
        userId: 'user-1',
        username: 'reader',
        email: 'reader@example.com',
        expiresAt: '2026-12-20T00:00:00.000Z',
        role: 'moderator',
      }),
    ).toEqual({
      token: 'abc',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2026-12-20T00:00:00.000Z',
      role: 'moderator',
    });
    expect(
      parseSession({
        token: 'abc',
        userId: 'user-1',
        email: 'reader@example.com',
        expiresAt: '2026-12-20T00:00:00.000Z',
      }),
    ).toBeNull();
  });
});
