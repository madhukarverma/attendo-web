import { vitestReporters } from '@attendo/config/reporters';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Unit tests for the app's modules (env schema, CSP, safe redirects, the proxy's access rules,
// errors, the logger, the cron guard, health). Pages and the proxy itself are covered by
// Playwright (e2e/). `server-only` throws outside a React Server build, so tests swap it for an
// empty module.
export default defineConfig({
  resolve: {
    alias: { 'server-only': fileURLToPath(new URL('./src/test/server-only.ts', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    reporters: vitestReporters,
  },
});
