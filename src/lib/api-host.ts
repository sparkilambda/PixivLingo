/**
 * Host match patterns for the Worker origin.
 * Firefox ignores a pattern that includes a port, so the port is omitted.
 * Localhost also grants 127.0.0.1, and the reverse, because either name may be used.
 */
export function apiHostMatchPatterns(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return [];
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return [];
  }

  const hosts = new Set<string>([url.hostname]);
  if (url.hostname === 'localhost') {
    hosts.add('127.0.0.1');
  } else if (url.hostname === '127.0.0.1') {
    hosts.add('localhost');
  }

  return [...hosts].map((host) => `${url.protocol}//${host}/*`);
}
