export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 24;

const EDGE = /^[\p{L}\p{N}]$/u;
const BODY = /^[\p{L}\p{N} ._-]+$/u;

/** NFKC, trim, and collapse internal whitespace. */
export function normalizeDisplayName(value: string): string {
  return value.normalize('NFKC').trim().replace(/ {2,}/g, ' ');
}

function codePointLength(value: string): number {
  return [...value].length;
}

/**
 * A public display name: 2–24 code points, letters/digits plus space `_` `-` `.`,
 * starting and ending with a letter or digit.
 */
export function parseDisplayName(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const name = normalizeDisplayName(value);
  const length = codePointLength(name);
  if (length < DISPLAY_NAME_MIN || length > DISPLAY_NAME_MAX) {
    return null;
  }
  if (!BODY.test(name)) {
    return null;
  }

  const chars = [...name];
  const first = chars[0];
  const last = chars[chars.length - 1];
  if (!first || !last || !EDGE.test(first) || !EDGE.test(last)) {
    return null;
  }
  return name;
}

/** Case-insensitive uniqueness key for a normalized display name. */
export function displayNameKey(name: string): string {
  return name.toLowerCase();
}

/**
 * Parse a set-or-clear payload. `null` and blank strings clear the name.
 * Any other invalid value returns `{ ok: false }`.
 */
export function parseDisplayNameInput(
  value: unknown,
): { ok: true; name: string | null } | { ok: false } {
  if (value === null) {
    return { ok: true, name: null };
  }
  if (typeof value !== 'string') {
    return { ok: false };
  }
  if (normalizeDisplayName(value).length === 0) {
    return { ok: true, name: null };
  }
  const name = parseDisplayName(value);
  if (!name) {
    return { ok: false };
  }
  return { ok: true, name };
}
