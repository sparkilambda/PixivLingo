import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadSelect() {
  vi.resetModules();
  const [{ MockProvider }, { RemoteProvider }, { selectProvider }] =
    await Promise.all([
      import('./mock'),
      import('./remote'),
      import('./select'),
    ]);
  return { MockProvider, RemoteProvider, selectProvider };
}

describe('selectProvider', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses MockProvider when the mock flag is on', async () => {
    vi.stubEnv('WXT_USE_MOCK', 'true');
    vi.stubEnv('WXT_API_BASE_URL', '');
    const { MockProvider, selectProvider } = await loadSelect();

    expect(await selectProvider()).toBeInstanceOf(MockProvider);
  });

  it('uses RemoteProvider when the mock flag is off and an API URL is set', async () => {
    vi.stubEnv('WXT_USE_MOCK', 'false');
    vi.stubEnv('WXT_API_BASE_URL', 'http://localhost:8787');
    const { RemoteProvider, selectProvider } = await loadSelect();

    const first = await selectProvider();
    const second = await selectProvider();
    expect(first).toBeInstanceOf(RemoteProvider);
    expect(second).toBe(first);
  });

  it('throws when the mock flag is off and no API URL is set', async () => {
    vi.stubEnv('WXT_USE_MOCK', 'false');
    vi.stubEnv('WXT_API_BASE_URL', '');
    const { selectProvider } = await loadSelect();

    await expect(selectProvider()).rejects.toThrow(/WXT_API_BASE_URL/);
  });
});
