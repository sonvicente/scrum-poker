import js from '@eslint/js';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const features = ['identity', 'room', 'voting'];
const sharedLayers = ['components', 'lib', 'hooks', 'utils', 'types'];

// Bulletproof React: shared -> stores -> features -> app. A feature never imports another feature.
const zones = [
  ...sharedLayers.map((layer) => ({
    target: `./src/${layer}`,
    from: ['./src/features', './src/stores', './src/app'],
  })),
  { target: './src/stores', from: ['./src/features', './src/app'] },
  { target: './src/features', from: './src/app' },
  ...features.map((feature) => ({
    target: `./src/features/${feature}`,
    from: features.filter((f) => f !== feature).map((f) => `./src/features/${f}`),
  })),
];

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { import: importPlugin },
    settings: { 'import/resolver': { typescript: { project: './tsconfig.json' } } },
    rules: {
      'import/no-restricted-paths': ['error', { zones }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
