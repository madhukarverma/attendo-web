import { defineConfig } from 'vitest/config';

// Spec 14.1: packages/core needs 95% line and branch coverage.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    reporters: ['dot'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/test-support/**', 'src/**/types.ts', 'src/index.ts'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
});
