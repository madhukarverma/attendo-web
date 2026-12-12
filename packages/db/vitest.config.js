// Plain JavaScript, so the package's TypeScript program needs no Node types.
import { vitestReporters } from '@attendo/config/reporters';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    reporters: vitestReporters,
    coverage: {
      provider: 'v8',
      include: ['src/schemas/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      // json-summary writes coverage/coverage-summary.json, the output turbo caches.
      reporter: ['text-summary', 'json-summary'],
      // The schemas guard every synced write (SEC-S-007), so they share packages/sync's 90%.
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
