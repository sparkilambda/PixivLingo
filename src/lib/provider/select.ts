import { apiBaseUrl } from '../api';
import { getSessionToken } from '../storage';
import { RemoteProvider } from './remote';
import type { TranslationProvider } from './types';

let mockProvider: Promise<TranslationProvider> | undefined;
let remoteProvider: RemoteProvider | undefined;

async function loadMockProvider(): Promise<TranslationProvider> {
  const {
    MockProvider,
    createStorageSubmissionStore,
    createStorageVoteStore,
    createStorageDisplayNameStore,
    createStorageReportStore,
    createStorageRequestStore,
    createStoragePostStore,
    createStorageProfileStore,
  } = await import('./mock');
  return new MockProvider(
    undefined,
    createStorageSubmissionStore(),
    createStorageVoteStore(),
    createStorageDisplayNameStore(),
    createStorageReportStore(),
    createStorageRequestStore(),
    createStoragePostStore(),
    createStorageProfileStore(),
  );
}

/** Pick mock or remote from the compile-time build flag. */
export async function selectProvider(): Promise<TranslationProvider> {
  if (import.meta.env.WXT_USE_MOCK === 'true') {
    mockProvider ??= loadMockProvider();
    return mockProvider;
  }

  const baseUrl = apiBaseUrl();
  if (!baseUrl) {
    throw new Error('WXT_API_BASE_URL is required for a remote build');
  }

  remoteProvider ??= new RemoteProvider(baseUrl, getSessionToken);
  return remoteProvider;
}
