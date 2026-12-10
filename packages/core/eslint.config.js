import { defineConfig } from 'eslint/config';
import { defineAttendoConfig } from '@attendo/config/eslint';

export default defineConfig(defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }), {
  // Tests never ship, so they may import vitest. The 4.5 purity rule
  // (zod, date-fns and uuid only) applies to the source files.
  files: ['src/**/*.test.ts'],
  rules: { 'boundaries/dependencies': 'off' },
});
