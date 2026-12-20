import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'wxt';
import { apiHostMatchPatterns } from './src/lib/api-host';

function apiHostPermissions(): string[] {
  const mode =
    process.env.NODE_ENV === 'production' ? 'production' : 'development';
  const env = loadEnv(mode, process.cwd(), '');
  return apiHostMatchPatterns(env.WXT_API_BASE_URL ?? '');
}

const hostPermissions = apiHostPermissions();

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'PixivLingo',
    description: 'Translations on Pixiv artwork, for learning Japanese.',
    permissions: ['storage'],
    ...(hostPermissions.length > 0
      ? { host_permissions: hostPermissions }
      : {}),
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
