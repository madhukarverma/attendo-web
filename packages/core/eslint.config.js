import { defineAttendoConfig } from '@attendo/config/eslint';

export default [
  ...defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    // The purity rule (spec 4.5) is about the domain code that ships. Tests and the Vitest
    // config run only under Vitest, so they may import it.
    files: ['**/*.test.ts', 'vitest.config.ts'],
    rules: { 'boundaries/dependencies': 'off' },
  },
];
