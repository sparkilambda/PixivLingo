/** `WXT_USE_MOCK=true` turns mock on. Any other value, or no value, means remote. */
export function isMockBuild(value: string | undefined): boolean {
  return value?.trim() === 'true';
}

function isHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Remote builds and ordinary dev need an http(s) API URL.
 * Mock builds may omit it.
 */
export function assertBuildEnv(input: {
  useMock: boolean;
  apiBaseUrl: string;
}): void {
  if (input.useMock) {
    return;
  }

  const trimmed = input.apiBaseUrl.trim();
  if (!trimmed) {
    throw new Error(
      'WXT_API_BASE_URL is required unless WXT_USE_MOCK=true. Copy .env.example to .env, or use a mock script.',
    );
  }

  if (!isHttpUrl(trimmed)) {
    throw new Error(
      'WXT_API_BASE_URL must be an http or https URL unless WXT_USE_MOCK=true.',
    );
  }
}
