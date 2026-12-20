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
