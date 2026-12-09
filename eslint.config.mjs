import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['.claude/**', 'coverage/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  {
    files: ['*.{js,mjs}', 'scripts/**', 'test/**', 'src/check-vendor.mjs', 'src/check-brand.mjs', 'browser/server.mjs', 'browser/*.spec.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright specifications contain callbacks that execute in the browser.
    files: ['src/theme.js', 'src/update.js', 'src/keyring.js', 'src/appmarks.js', 'browser/fixture.js', 'browser/update-fixture.js', 'browser/legal-fixture.js', 'browser/*.spec.js'],
    languageOptions: { globals: globals.browser },
  },
];
