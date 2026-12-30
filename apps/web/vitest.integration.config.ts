import { defineConfig } from 'vitest/config';
import unit from './vitest.config.ts';

// Integration tests (ADR-0038): the app's own server actions, route handlers, proxy, device
// database and sync engine against the local Supabase stack, without a browser. They run as
// `pnpm test:integration`; integration/CLAUDE.md says what is real in them and what they need.
export default defineConfig({
  resolve: unit.resolve,
  test: {
    ...unit.test,
    include: ['integration/**/*.test.ts'],
    globalSetup: './integration/stack.ts',
    setupFiles: ['fake-indexeddb/auto', './integration/setup.ts'],
    // Each test signs new students up (Supabase hashes their passwords) and waits for real answers.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    expect: { poll: { timeout: 15_000 } },
    // What supabase-js writes to the console here for good reasons: a session that has ended, and
    // more than one client in a document, since the server's are in this process too.
    onConsoleLog: (log) => !/Invalid Refresh Token|Multiple GoTrueClient instances/u.test(log),
  },
});
