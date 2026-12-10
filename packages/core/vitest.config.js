// Plain JS on purpose: spec 4.5 lets packages/core import only zod, date-fns and uuid, and the
// boundaries rule checks TypeScript files. Tests use Vitest's globals for the same reason.
export default {
  test: {
    globals: true,
    include: ['src/**/*.test.ts'],
    reporters: process.env.CI ? ['default'] : ['dot'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/index.ts'],
      // Spec 14.1: 95% line and branch coverage for packages/core.
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
};
