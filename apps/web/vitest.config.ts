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
    // Server variables 20.1 requires, so modules that read serverEnv load. Placeholders that
    // reach nothing: tests that call Upstash or Turnstile pass fakes instead.
    env: {
      UPSTASH_REDIS_REST_URL: 'https://unit-test.upstash.invalid',
      UPSTASH_REDIS_REST_TOKEN: 'unit-test-placeholder-token',
      TURNSTILE_SECRET_KEY: 'unit-test-placeholder-secret',
    },
    reporters: vitestReporters,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      // json-summary writes coverage/coverage-summary.json, the output turbo caches.
      reporter: ['text-summary', 'json-summary'],
      // Spec 14.1: feature code (src/features, from Stage 1) keeps 70%. Pages and layouts are
      // proved by Playwright instead, so the rest of the app has no threshold.
      thresholds: {
        'src/features/**': { lines: 70, branches: 70, functions: 70, statements: 70 },
      },
    },
  },
});
