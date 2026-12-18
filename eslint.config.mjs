import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    // frontend/ has its own Next.js ESLint config (run: npm run lint -w @billora/frontend).
    ignores: ['**/node_modules/**', '**/dist/**', '**/.next/**', '**/coverage/**', 'frontend/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'warn',
    },
  },
  {
    // CLI scripts report to the terminal.
    files: ['scripts/**'],
    rules: { 'no-console': 'off' },
  },
);
