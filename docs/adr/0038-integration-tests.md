# ADR-0038: Integration tests run the app's code against the local Supabase stack

- Status: Accepted
- Date: 2026-12-30

## Context

Spec 14.1 has unit tests with fakes, pgTAP and Playwright. Between them was a gap. pgTAP runs in one
transaction, so it sees no two devices at the same moment, no REST API and no real session. The unit
tests of the sync engine and the server actions trust fakes that somebody wrote after the server's
rules. Playwright has everything, but at some seconds a test it holds only the critical journeys
(14.2). pgTAP checks that `sync_push` takes its advisory lock, but no test showed what the lock is
for: that no mark gets lost when several devices sync at the same moment (4.4.5).

On 30 Dec 2026 the Owner asked for more effort in integration tests than in unit tests.

## Decision

- `apps/web/integration/` holds Vitest tests that run the app's own server actions, auth callback,
  proxy, stores, sync engine and device database against the local Supabase stack, without a browser
  (`integration/CLAUDE.md`). Students are made as real ones are: sign-up, the mailed link,
  onboarding.
- Only what this process has no copy of is a stand-in: Next.js's request context, and the three
  services on the internet (Turnstile, leaked passwords, Upstash).
- They run as `pnpm test:integration`, in the `web` job of every PR, after the stack starts and
  before the build. A red one blocks the merge like the smoke set.
- `FakeSyncServer`, which the unit tests of `packages/sync` run on, gets the same changes as the real
  server in one of them and must answer the same. `@attendo/sync` exports it for that, as
  `@attendo/sync/fake-server`.
- New work that crosses a boundary (a server action with a database function, a synced table, a
  second device or student) gets its proof here first. Unit tests keep their gates (14.1) and hold
  the rules that are pure logic; journeys stay in Playwright.

## Consequences

- About 15 seconds more in a job of 5 to 6 minutes, and no new package.
- The tests need the stack, so `pnpm test` stays without them.
- They add students to the stack that the smoke set then uses, and nothing else, so neither sees the
  other.
- fake-indexeddb isn't a browser's database, and jsdom has no Web Locks, so several tabs, storage
  that a browser clears and the service worker stay with Playwright.

## Alternatives considered

- **More Playwright tests:** the same proof at 10 to 20 times the time, and harder to bring two
  devices to the same moment.
- **Calling the server actions over HTTP on `next start`:** the actions' IDs change with each build,
  and the tests would wait for the build.
- **pgTAP with several connections (dblink):** proves the locks, but none of the app's code.
