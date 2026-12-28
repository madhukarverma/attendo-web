// apps/web lint: the shared preset (4.5 boundaries, SEC-S-009, rule 0.4.11) plus the Next.js and
// React Hooks plugins (D5, ADR-0024). React Hooks 7 also carries the React Compiler rules
// (PERF-N-010).
import nextPlugin from '@next/eslint-plugin-next';
import { defineAttendoConfig } from '@attendo/config/eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  // The bundled service worker (serwist.config.ts).
  defineAttendoConfig({ tsconfigRootDir: import.meta.dirname, ignores: ['public/sw.js'] }),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [nextPlugin.configs['core-web-vitals'], reactHooks.configs.flat['recommended-latest']],
    // Where the routes are, also for the commit hook, which lints from the repo's root.
    settings: { next: { rootDir: import.meta.dirname } },
  },
);
