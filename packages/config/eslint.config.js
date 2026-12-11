import { defineAttendoConfig } from './eslint.js';

export default defineAttendoConfig({
  tsconfigRootDir: import.meta.dirname,
  // reporters.d.ts only declares the types of reporters.js; this package has no tsconfig to lint it.
  ignores: ['test/fixtures/', 'reporters.d.ts'],
});
