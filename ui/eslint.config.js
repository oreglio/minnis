import js from '@eslint/js';
import globals from 'globals';

const rules = {
  ...js.configs.recommended.rules,
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-unused-vars': [
    'error',
    {
      ignoreRestSiblings: true,
      varsIgnorePattern: '^_',
      argsIgnorePattern: '^_',
      destructuredArrayIgnorePattern: '^_',
    },
  ],
};

export default [
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser }, rules },
  { files: ['*.{js,mjs}', 'test/**/*.js'], languageOptions: { globals: globals.node }, rules },
];
