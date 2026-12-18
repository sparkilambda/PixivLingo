import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'PixivLingo',
    description: 'Translations on Pixiv artwork, used to teach Japanese.',
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
