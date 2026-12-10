import { defineConfig } from 'vitest/config';

// Spec 14.1: packages/core keeps 95% line and branch coverage.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    reporters: process.env.CI ? ['default', 'github-actions'] : ['dot'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts'],
      // json-summary writes coverage/coverage-summary.json, the file the 15.5 coverage gate reads.
      reporter: ['text-summary', 'json-summary'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
});
