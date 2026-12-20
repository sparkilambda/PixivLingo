import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'wxt';

function apiHostPermissions(): string[] {
  const mode =
    process.env.NODE_ENV === 'production' ? 'production' : 'development';
  const env = loadEnv(mode, process.cwd(), '');
  const raw = env.WXT_API_BASE_URL?.trim();
  if (!raw) {
    return [];
  }

  try {
    return [`${new URL(raw).origin}/*`];
  } catch {
    return [];
  }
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
