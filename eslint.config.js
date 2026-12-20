import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import wxtAutoImports from './.wxt/eslint-auto-imports.mjs';

export default defineConfig([
  globalIgnores([
    '.output/**',
    '.wxt/**',
    '.wrangler/**',
    'worker/.wrangler/**',
    'worker/worker-configuration.d.ts',
    'coverage/**',
    'node_modules/**',
    'playwright-report/**',
    'test-results/**',
    'blob-report/**',
  ]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  wxtAutoImports,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      // Playwright fixtures must destructure their first argument, even when unused.
      'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat.recommended,
  },
  {
    files: ['worker/**/*.ts'],
    languageOptions: {
      globals: {
        ...globals.worker,
      },
    },
  },
  eslintConfigPrettier,
]);
