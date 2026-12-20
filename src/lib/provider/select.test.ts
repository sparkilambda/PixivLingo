import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { providerSourceItem } from '../storage';
import { MockProvider } from './mock';
import { RemoteProvider } from './remote';
import { selectProvider } from './select';

describe('selectProvider', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubEnv('WXT_API_BASE_URL', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses MockProvider by default', async () => {
    expect(await selectProvider()).toBeInstanceOf(MockProvider);
  });

  it('falls back to MockProvider when remote is selected without an API URL', async () => {
    await providerSourceItem.setValue('remote');
    vi.stubEnv('WXT_API_BASE_URL', '');

    expect(await selectProvider()).toBeInstanceOf(MockProvider);
  });

  it('uses RemoteProvider when remote is selected and an API URL is set', async () => {
    await providerSourceItem.setValue('remote');
    vi.stubEnv('WXT_API_BASE_URL', 'http://localhost:8787');

    expect(await selectProvider()).toBeInstanceOf(RemoteProvider);
  });
});
