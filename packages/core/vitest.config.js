// Plain JavaScript on purpose: importing vitest/config into the TypeScript program would pull in
// Node's global types, and packages/core must type-check without them (spec 4.2: no I/O).
import { vitestReporters } from '@attendo/config/reporters';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    reporters: vitestReporters,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts', 'src/test-fixtures/**'],
      // json-summary writes coverage/coverage-summary.json, the output turbo caches.
      reporter: ['text-summary', 'json-summary'],
      // Spec 14.1: packages/core keeps 95% line and branch coverage.
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
});
