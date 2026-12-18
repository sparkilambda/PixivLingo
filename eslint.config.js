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
  },
  reactHooks.configs.flat.recommended,
  eslintConfigPrettier,
]);
