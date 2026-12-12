// Plain JavaScript, so the TypeScript program of this browser package needs no Node types.
import { vitestReporters } from '@attendo/config/reporters';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // fake-indexeddb puts an in-memory IndexedDB on the global scope for Dexie (spec 4.4.10).
    setupFiles: ['fake-indexeddb/auto'],
    reporters: vitestReporters,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/test-support/**'],
      // json-summary writes coverage/coverage-summary.json, the output turbo caches.
      reporter: ['text-summary', 'json-summary'],
      // Spec 14.1: 90% for packages/sync.
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
