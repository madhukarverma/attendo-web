---
paths:
  - 'packages/sync/**'
---

# packages/sync (offline engine, spec 4.4)

- Personal tables (4.4.1) change only through `sync_push`. Never write them with supabase-js
  directly: they have no write policies (6.7).
- Local write (4.4.4): validate with the table's Zod schema, write Dexie with
  `client_updated_at`, append an outbox entry with a v7 `opId`, update the UI at once, push 2
  seconds later (debounced).
- Push (4.4.5): at most 100 entries, oldest first. Remove applied and stale entries. On rejected
  ones, keep the entry, count the attempt and record the code; after 5 attempts move it to
  `outbox_dead` and show `SYNC-204`. One change the server can't read (a NUL in its text) has it
  refuse the whole call: the transport finds that one and lets the others through. It takes an
  answer of Postgres's class 22 for that, so `sync_push` itself never raises one for another reason.
- Pull (4.4.6): `sync_pull(since_seq, 500)`, keep `max_seq` as the cursor, repeat while the page
  is full. A pending local change with a newer `client_updated_at` wins until it's pushed.
- A new synced table or column: a new Dexie version that only adds, and one more on
  `SYNC_VERSION`, because a tab of an older release may be open on the same database
  (`src/version.ts`, `src/db.ts`).
- Push and pull only with the session of the database's own student (4.4.9): the transport checks.
  SYNC-202 shows a banner that asks for a new sign-in, so it means a session that has ended.
- IDs and time come from `packages/core` (4.4.3, 14.3): never `Date.now()` or a second ID scheme.
- Sign-out (4.4.9): final push, warn with `SYNC-205` if entries remain, then clear Dexie and the
  query cache for that user.
- Workspace imports: `packages/core` and `packages/db`; never `apps/web` (4.5).
- Tests: Vitest with `fake-indexeddb`, 90% coverage gate (14.1). pgTAP for `sync_push` and
  `sync_pull` lives in `supabase/tests/` (4.4.10). Tests name the section, for example
  `"4.4.5 push is idempotent"`.
- Never log row contents: they are personal data (0.4 rule 10).
