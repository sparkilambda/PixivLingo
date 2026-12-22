export type ProviderSource = 'mock' | 'remote';

/**
 * Compile-time data source. Compare `import.meta.env.WXT_USE_MOCK` directly
 * so the bundler can drop the unused provider.
 */
export const PROVIDER_SOURCE: ProviderSource =
  import.meta.env.WXT_USE_MOCK === 'true' ? 'mock' : 'remote';
