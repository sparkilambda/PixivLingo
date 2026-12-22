const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

/** Trim and lowercase. Stored usernames are lowercase, so lookup is case-insensitive. */
export function normalizeUsername(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const username = value.trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) {
    return null;
  }
  return username;
}
