import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'wxt';
import { apiHostMatchPatterns } from './src/lib/api-host';
import { assertBuildEnv, isMockBuild } from './src/lib/build-env';
import {
  extensionDescription,
  extensionName,
  geckoSettings,
  isBetaChannel,
  outputDirTemplate,
  zipArtifactTemplate,
} from './src/lib/release-channel';

function readBuildEnv(): {
  useMock: boolean;
  apiBaseUrl: string;
  beta: boolean;
} {
  const mode =
    process.env.NODE_ENV === 'production' ? 'production' : 'development';
  const env = loadEnv(mode, process.cwd(), '');
  const useMock = isMockBuild(env.WXT_USE_MOCK ?? process.env.WXT_USE_MOCK);
  return {
    useMock,
    apiBaseUrl: env.WXT_API_BASE_URL ?? process.env.WXT_API_BASE_URL ?? '',
    // Mock review builds stay on the mock channel even if a beta flag is set.
    beta:
      !useMock &&
      isBetaChannel(env.WXT_RELEASE_CHANNEL ?? process.env.WXT_RELEASE_CHANNEL),
  };
}

const buildEnv = readBuildEnv();
process.env.WXT_USE_MOCK = buildEnv.useMock ? 'true' : 'false';

const hostPermissions = [
  'https://www.pixiv.net/*',
  'https://i.pximg.net/*',
  ...apiHostMatchPatterns(buildEnv.apiBaseUrl),
];

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  outDirTemplate: outputDirTemplate({
    useMock: buildEnv.useMock,
    beta: buildEnv.beta,
  }),
  manifest: ({ browser }) => ({
    name: extensionName(buildEnv.beta),
    description: extensionDescription(buildEnv.beta),
    permissions: ['storage', 'declarativeNetRequest'],
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: geckoSettings(buildEnv.beta),
          },
        }
      : {}),
    host_permissions: hostPermissions,
    declarative_net_request: {
      rule_resources: [
        {
          id: 'pximg_referer',
          enabled: true,
          path: 'rules.json',
        },
      ],
    },
  }),
  zip: {
    artifactTemplate: zipArtifactTemplate(buildEnv.beta),
    excludeSources: [
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'blob-report/**',
    ],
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
