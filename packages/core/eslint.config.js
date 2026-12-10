import { defineAttendoConfig } from '@attendo/config/eslint';

export default [
  ...defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    // Test tooling, not domain code: the 4.5 purity rule covers src/ only.
    files: ['vitest.config.ts', 'src/**/*.test.ts'],
    rules: { 'boundaries/dependencies': 'off' },
  },
];
