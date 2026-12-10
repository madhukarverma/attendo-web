import { defineAttendoConfig } from '@attendo/config/eslint';

export default [
  ...defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }),
  // Spec 4.5 keeps src/ pure (zod, date-fns and uuid only). Tests and the Vitest config also need vitest.
  {
    files: ['test/**/*.ts', 'vitest.config.ts'],
    rules: { 'boundaries/dependencies': 'off' },
  },
];
