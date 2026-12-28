const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'ios/*', 'android/*', '.expo/*'],
  },
  {
    rules: {
      'react/no-unescaped-entities': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/ban-ts-comment': 'warn',
    },
  },
  {
    files: ['**/__tests__/**'],
    rules: { 'react/display-name': 'off' },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', process: 'readonly', console: 'readonly' } },
  },
  {
    files: ['scripts/**/*.js'],
    languageOptions: { globals: { Buffer: 'readonly', __dirname: 'readonly' } },
  },
  {
    files: ['scripts/**/__tests__/*.js'],
    languageOptions: { globals: { describe: 'readonly', it: 'readonly', expect: 'readonly', jest: 'readonly' } },
  },
  {
    files: ['scripts/packing-study/viewer.js'],
    languageOptions: {
      globals: Object.fromEntries(
        [
          'experiments',
          'exampleData',
          'parseStudy',
          'categories',
          'boxNames',
          'evaluate',
          'prepareBoxes',
          'BOX_TYPES',
          'BOX_SPECS',
          'packSmallItems',
          'CSV_HEADER',
        ].map(name => [name, 'readonly']),
      ),
    },
  },
]);
