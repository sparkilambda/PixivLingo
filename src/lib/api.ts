/** API origin from the WXT env var, without a trailing slash. */
export function apiBaseUrl(): string | undefined {
  const value = import.meta.env.WXT_API_BASE_URL;
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim().replace(/\/$/, '');
  return trimmed.length > 0 ? trimmed : undefined;
}

export function hasApi(): boolean {
  return apiBaseUrl() !== undefined;
}

/**
 * Call `fetch` as a free function. Firefox throws if native fetch is invoked
 * as a method, which happens when a class stores `fetch` and calls `this.fetchImpl()`.
 */
export function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  return fetch(input, init);
}
