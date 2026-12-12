// Plain JavaScript, so the TypeScript program of this browser package needs no Node types.
import { vitestReporters } from '@attendo/config/reporters';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Vitest empties CSS imports by default; tests read tokens.css as text (?raw).
    css: { include: [/tokens\.css/] },
    // Quiet locally, annotated in CI (TG3 output defaults).
    reporters: vitestReporters,
    coverage: {
      provider: 'v8',
      // The components too (.tsx); stories and the Foundations pages are documentation.
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.tsx', 'src/foundations/**'],
      // json-summary writes coverage/coverage-summary.json, the output turbo caches.
      reporter: ['text-summary', 'json-summary'],
      // Spec 14.1: 80% for packages/ui.
      thresholds: { lines: 80, branches: 80, functions: 80, statements: 80 },
    },
  },
});
