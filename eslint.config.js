import js from '@eslint/js';
import vueTsEslintConfig from '@vue/eslint-config-typescript';
import prettier from 'eslint-config-prettier';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';

// PLAN §18: one wrapper, so the scanning library can be replaced locally. A later
// `no-restricted-imports` block replaces an earlier one, so every block lists this path too.
const qrScannerPath = {
  name: 'qr-scanner',
  message: 'Import from "@/import/qrScanner"; it is the only file that uses qr-scanner.',
};

export default [
  { ignores: ['dist/**', 'dev-dist/**', 'coverage/**', 'playwright-report/**', 'test-results/**'] },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  ...vueTsEslintConfig(),
  {
    files: ['src/**/*.{ts,vue}', 'tests/unit/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.config.{js,ts}', 'tests/e2e/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      'vue/no-v-html': 'error',
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/component-api-style': ['error', ['script-setup']],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['**/*.{ts,vue}'],
    ignores: ['src/import/qrScanner.ts'],
    rules: { 'no-restricted-imports': ['error', { paths: [qrScannerPath] }] },
  },
  {
    files: ['src/components/**/*.{ts,vue}', 'src/views/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            ...['dexie', '@/db/schema'].map((name) => ({
              name,
              message:
                'Components and views use repositories in src/db, never Dexie or the schema (PLAN §4.3).',
            })),
            qrScannerPath,
          ],
        },
      ],
    },
  },
  {
    files: ['tests/e2e/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            qrScannerPath,
            {
              name: '@playwright/test',
              importNames: ['test'],
              message:
                'Import test from the fixtures file ("./fixtures") so the console and CSP guard runs (PLAN §14.3).',
            },
          ],
        },
      ],
    },
  },
  prettier,
];
