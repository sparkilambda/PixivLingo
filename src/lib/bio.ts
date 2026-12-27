export const BIO_MAX = 300;
export const BIO_MAX_LINES = 5;

const URL_IN_BIO = /:\/\/|www\.|[a-z0-9-]+\.[a-z]{2,}\//i;

export type BioError = 'invalid_bio';

export type ParseBioResult =
  { ok: true; bio: string | null } | { ok: false; error: BioError };

function lineCount(value: string): number {
  if (value.length === 0) {
    return 0;
  }
  return value.split('\n').length;
}

/**
 * Plain-text bio: trim, 0–300 characters, at most 5 lines, and no URL-like
 * text. An empty value clears the bio.
 */
export function parseBio(value: unknown): ParseBioResult {
  if (typeof value !== 'string') {
    return { ok: false, error: 'invalid_bio' };
  }

  const bio = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (bio.length === 0) {
    return { ok: true, bio: null };
  }
  if (bio.length > BIO_MAX || lineCount(bio) > BIO_MAX_LINES) {
    return { ok: false, error: 'invalid_bio' };
  }
  if (URL_IN_BIO.test(bio)) {
    return { ok: false, error: 'invalid_bio' };
  }
  return { ok: true, bio };
}
