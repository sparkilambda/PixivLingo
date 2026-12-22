import { isMockBuild } from './build-env';

export type ProviderSource = 'mock' | 'remote';

/** Compile-time data source. Production builds are always remote. */
export const PROVIDER_SOURCE: ProviderSource = isMockBuild(
  import.meta.env.WXT_USE_MOCK,
)
  ? 'mock'
  : 'remote';
