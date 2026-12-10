import { defineAttendoConfig } from '@attendo/config/eslint';

export default [
  ...defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    // Spec 4.5 keeps the shipped source pure (zod, date-fns and uuid only). Tests and the Vitest
    // config are not shipped, so they may import vitest.
    files: ['src/**/*.test.ts', 'vitest.config.ts'],
    rules: { 'boundaries/dependencies': 'off' },
  },
];
