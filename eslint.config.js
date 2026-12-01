// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*'],
  },
  {
    // Fichiers de test : variables globales de Jest
    files: ['tests/ui/**'],
    languageOptions: {
      globals: { jest: 'readonly', test: 'readonly', expect: 'readonly' },
    },
  },
]);
