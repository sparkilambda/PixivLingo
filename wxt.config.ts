import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'wxt';
import { apiHostMatchPatterns } from './src/lib/api-host';
import { assertBuildEnv, isMockBuild } from './src/lib/build-env';

function readBuildEnv(): { useMock: boolean; apiBaseUrl: string } {
  const mode =
    process.env.NODE_ENV === 'production' ? 'production' : 'development';
  const env = loadEnv(mode, process.cwd(), '');
  return {
    useMock: isMockBuild(env.WXT_USE_MOCK ?? process.env.WXT_USE_MOCK),
    apiBaseUrl: env.WXT_API_BASE_URL ?? process.env.WXT_API_BASE_URL ?? '',
  };
}

const buildEnv = readBuildEnv();
process.env.WXT_USE_MOCK = buildEnv.useMock ? 'true' : 'false';

const hostPermissions = apiHostMatchPatterns(buildEnv.apiBaseUrl);

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  outDirTemplate: buildEnv.useMock
    ? '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}-mock'
    : '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}',
  manifest: {
    name: 'PixivLingo',
    description: 'Translations on Pixiv artwork, for learning Japanese.',
    permissions: ['storage'],
    ...(hostPermissions.length > 0
      ? { host_permissions: hostPermissions }
      : {}),
  },
  hooks: {
    'build:before': () => {
      assertBuildEnv(buildEnv);
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
    define: {
      'import.meta.env.WXT_USE_MOCK': JSON.stringify(
        buildEnv.useMock ? 'true' : 'false',
      ),
    },
  }),
});
