import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const NO_HEX_OR_FONT_SELECTORS = [
  {
    selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]',
    message: 'Do not use hex colour literals outside components/theme.ts.',
  },
  {
    selector: 'Literal[value=/^(Press Start 2P|Space Mono|JetBrains Mono|PressStart2P|SpaceMono|JetBrainsMono)/]',
    message: 'Do not use font family literals outside components/theme.ts.',
  },
];

export default tseslint.config(
  {
    ignores: ['node_modules/**', '.expo/**', 'dist/**', 'build/**', 'coverage/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-expect-error': 'allow-with-description',
        },
      ],
      'no-warning-comments': [
        'error',
        {
          terms: ['todo', 'fixme', 'hack'],
          location: 'anywhere',
        },
      ],
      'no-restricted-syntax': ['error', ...NO_HEX_OR_FONT_SELECTORS],
    },
  },
  // Allow hex colour and font literals strictly inside components/theme.ts
  {
    files: ['components/theme.ts'],
    rules: {
      'no-restricted-syntax': 'off',
    },
  },
  // Architectural boundary: engine/ is pure TypeScript rules only
  {
    files: ['engine/**/*.ts', 'engine/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'engine/ must not import react.' },
            { name: 'react-native', message: 'engine/ must not import react-native.' },
            { name: 'zustand', message: 'engine/ must not import zustand.' },
          ],
          patterns: [
            { group: ['expo', 'expo-*', 'expo/*'], message: 'engine/ must not import Expo modules.' },
            { group: ['firebase', 'firebase/*', '@react-native-firebase/*'], message: 'engine/ must not import Firebase.' },
            {
              group: [
                '../data',
                '../data/*',
                '../**/data',
                '../**/data/*',
                '../store',
                '../store/*',
                '../**/store',
                '../**/store/*',
                '../services',
                '../services/*',
                '../**/services',
                '../**/services/*',
                '../components',
                '../components/*',
                '../**/components',
                '../**/components/*',
                '../screens',
                '../screens/*',
                '../**/screens',
                '../**/screens/*',
              ],
              message: 'engine/ must not import upper layers (data, store, services, components, screens).',
            },
          ],
        },
      ],
    },
  },
  // Architectural boundary: components/ cannot import store, data, or Firebase
  {
    files: ['components/**/*.ts', 'components/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['firebase', 'firebase/*', '@react-native-firebase/*'], message: 'components/ must not import Firebase.' },
            {
              group: [
                '../store',
                '../store/*',
                '../**/store',
                '../**/store/*',
                '../data',
                '../data/*',
                '../**/data',
                '../**/data/*',
              ],
              message: 'components/ must not import store/ or data/.',
            },
          ],
        },
      ],
    },
  },
  // Architectural boundary: screens/ cannot import data/ or Firebase directly
  {
    files: ['screens/**/*.ts', 'screens/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['firebase', 'firebase/*', '@react-native-firebase/*'], message: 'screens/ must not import Firebase directly.' },
            {
              group: ['../data', '../data/*', '../**/data', '../**/data/*'],
              message: 'screens/ must not import data/ directly; go through store/.',
            },
          ],
        },
      ],
    },
  },
  // Config JS files use CommonJS module.exports
  {
    files: ['babel.config.js', 'jest.config.js'],
    languageOptions: {
      globals: {
        module: 'readonly',
        require: 'readonly',
        __dirname: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  }
);
