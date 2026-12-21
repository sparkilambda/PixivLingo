import { apiBaseUrl, hasApi } from '../api';
import { getProviderSource, getSessionToken } from '../storage';
import {
  createStorageSubmissionStore,
  createStorageVoteStore,
  MockProvider,
} from './mock';
import { RemoteProvider } from './remote';
import type { TranslationProvider } from './types';

const mockProvider = new MockProvider(
  undefined,
  createStorageSubmissionStore(),
  createStorageVoteStore(),
);

/** Pick mock or remote for this request. Remote needs a configured API URL. */
export async function selectProvider(): Promise<TranslationProvider> {
  const source = await getProviderSource();
  const baseUrl = apiBaseUrl();
  if (source === 'remote' && hasApi() && baseUrl) {
    return new RemoteProvider(baseUrl, getSessionToken);
  }

  return mockProvider;
}
