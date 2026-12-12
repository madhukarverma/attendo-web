// Lints the files at the repository root. Each workspace lints itself (turbo run lint).
// tools/semgrep holds Semgrep's test cases: deliberately bad code that `semgrep --test` checks.
import { defineAttendoConfig } from '@attendo/config/eslint';

export default defineAttendoConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['apps/', 'packages/', 'scripts/', 'tools/semgrep/'],
});
