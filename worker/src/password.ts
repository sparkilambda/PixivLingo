import { timingSafeEqual } from './crypto.ts';

/** Highest PBKDF2 iteration count workerd accepts. See ADR 0010. */
export const PASSWORD_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const PREFIX = 'pbkdf2-sha256';
const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 128;

const encoder = new TextEncoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

/** A password is not trimmed. Length is counted in code points after NFC. */
export function normalizePassword(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const password = value.normalize('NFC');
  const length = [...password].length;
  if (length < MIN_PASSWORD_LENGTH || length > MAX_PASSWORD_LENGTH) {
    return null;
  }
  return password;
}

async function deriveBits(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations,
    },
    key,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/** `pbkdf2-sha256$<iterations>$<salt base64>$<hash base64>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await deriveBits(password, salt, PASSWORD_ITERATIONS);
  return [
    PREFIX,
    String(PASSWORD_ITERATIONS),
    bytesToBase64(salt),
    bytesToBase64(hash),
  ].join('$');
}

type StoredPassword = {
  iterations: number;
  salt: Uint8Array;
  hash: string;
};

function parseStored(stored: string): StoredPassword | null {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    return null;
  }

  const iterations = Number(parts[1]);
  // workerd rejects a count above PASSWORD_ITERATIONS. A later, stronger hash
  // raises this ceiling in the same change that starts writing it.
  if (
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > PASSWORD_ITERATIONS
  ) {
    return null;
  }

  const salt = base64ToBytes(parts[2] ?? '');
  const hash = base64ToBytes(parts[3] ?? '');
  if (
    !salt ||
    salt.length !== SALT_BYTES ||
    !hash ||
    hash.length !== KEY_BYTES
  ) {
    return null;
  }

  return { iterations, salt, hash: parts[3] ?? '' };
}

/** Reads the iteration count from the stored hash and compares in constant time. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parsed = parseStored(stored);
  if (!parsed) {
    return false;
  }

  const hash = await deriveBits(password, parsed.salt, parsed.iterations);
  return timingSafeEqual(bytesToBase64(hash), parsed.hash);
}
