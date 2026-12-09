import process from 'node:process';
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import { createNodeResolver, flatConfigs } from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const testFiles = ['**/*.test.{ts,tsx,mts}', '**/__tests__/**/*.{ts,tsx,mts}'];

export default defineConfig(
  globalIgnores(['.agents/', 'coverage/', 'dist/']),
  eslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mts}'],
    extends: [tseslint.configs.recommended, flatConfigs.recommended, flatConfigs.typescript],
    settings: {
      'import-x/resolver-next': [
        createNodeResolver({
          extensions: ['.ts', '.tsx', '.mts', '.js', '.mjs', '.cjs', '.json', '.css'],
        }),
      ],
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['warn', { prefer: 'type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'import-x/order': [
        'warn',
        {
          groups: [['builtin', 'external'], 'internal', ['parent', 'sibling', 'index'], 'type'],
          'newlines-between': 'always',
        },
      ],
      'import-x/no-unresolved': 'error',
      'prefer-const': 'warn',
    },
  },
  {
    files: ['src/**/*.{ts,tsx,mts}'],
    ignores: testFiles,
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    },
  },
  {
    files: ['scripts/**/*.{ts,mts}', '*.config.{js,ts,mts}', ...testFiles],
    languageOptions: { globals: globals.nodeBuiltin },
  },
  eslintConfigPrettier
);
