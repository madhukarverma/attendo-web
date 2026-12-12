import { defineAttendoConfig } from '@attendo/config/eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }), {
  // node:test runs every test() it registers; the returned promise needs no handling.
  files: ['**/*.test.ts'],
  rules: {
    '@typescript-eslint/no-floating-promises': [
      'error',
      {
        allowForKnownSafeCalls: [{ from: 'package', name: ['test'], package: 'node:test' }],
      },
    ],
  },
});
