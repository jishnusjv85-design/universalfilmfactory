// CI-only lint: fails on names that are used but never defined — e.g. a component
// that was deleted but is still rendered (this blanked the Gallery page once).
import react from 'eslint-plugin-react';
import globals from 'globals';
export default [
  { ignores: ['**/dist/**', '**/node_modules/**'] },
  {
    files: ['frontend/src/**/*.{js,jsx}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react },
    rules: { 'no-undef': 'error', 'react/jsx-no-undef': 'error', 'react/jsx-uses-vars': 'error' },
  },
  {
    files: ['backend/src/**/*.js', 'frontend/scripts/**/*.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.node },
    rules: { 'no-undef': 'error' },
  },
];
