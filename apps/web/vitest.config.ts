import { vitestReporters } from '@attendo/config/reporters';
import { defineConfig } from 'vitest/config';

// Unit tests for the app's pure modules (env schema, CSP, safe redirects, the proxy's access
// rules). Pages and the proxy itself are covered by Playwright (e2e/).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    reporters: vitestReporters,
  },
});
