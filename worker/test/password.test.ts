import { describe, expect, it } from 'vitest';
import {
  PASSWORD_ITERATIONS,
  hashPassword,
  normalizePassword,
  verifyPassword,
} from '../src/password';

describe('password hashing', () => {
  it('verifies the password that was hashed', async () => {
    const stored = await hashPassword('correct horse');

    expect(await verifyPassword('correct horse', stored)).toBe(true);
  });

  it('rejects a different password', async () => {
    const stored = await hashPassword('correct horse');

    expect(await verifyPassword('wrong horse!!', stored)).toBe(false);
  });

  it('stores the iteration count', async () => {
    const stored = await hashPassword('correct horse');

    expect(stored.split('$')[1]).toBe(String(PASSWORD_ITERATIONS));
  });

  it('accepts 6 characters and rejects 5', () => {
    expect(normalizePassword('horses')).toBe('horses');
    expect(normalizePassword('short')).toBeNull();
  });

  it('uses a different salt for each hash', async () => {
    const first = await hashPassword('correct horse');
    const second = await hashPassword('correct horse');

    expect(first).not.toBe(second);
    expect(first.split('$')[2]).not.toBe(second.split('$')[2]);
  });
});
