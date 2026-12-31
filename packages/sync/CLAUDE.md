# packages/sync (`@attendo/sync`)

The offline engine for personal data (spec 4.4): Dexie on the device, the outbox, push and pull
against `sync_push` and `sync_pull`, the sync chip and sign-out; and the device's copy of shared
data. Read `.claude/rules/sync.md`
before changing anything here. Apps import it by name; `exports` points at `src/index.ts`.

## Files

| File | What's inside | Open it when |
|---|---|---|
| `src/index.ts` | The public entry | Adding or renaming an export |
| `src/tables.ts` | The synced tables this version knows and their Zod schemas (from `@attendo/db`) | Adding a synced table |
| `src/version.ts` | `SYNC_VERSION`: which synced tables and columns this version knows; the pull cursor and the tabs' sync lock carry it | Adding a synced table or column |
| `src/db.ts` | `SyncDatabase` (Dexie): the tables, `outbox`, `outbox_dead`, `meta` (the pull cursor, and that a first pull has finished), `shared` (the copy below); one database per user, closed for good once it is deleted | The device schema, a new Dexie version |
| `src/shared-copy.ts` | `createSharedCopy`: the last copy of shared data (ADR-0008), as the app's persist client saves it (shared-data.ts in apps/web), written at most once a second | Shared data offline |
| `src/local-write.ts` | `saveRow`, `deleteRow` (4.4.4): validate, stamp `client_updated_at`, write and queue in one transaction | A screen saves or deletes a row |
| `src/outbox.ts` | Batches, counts, the newest pending change of a row, dropping what a newer settled change replaced, "Retry" for dead entries | Outbox questions, the SYNC-204 banner |
| `src/push.ts` | `pushOutbox` (4.4.5): 100 at a time, oldest first; applied and stale removed, with older refused changes of the same row (a stale one moves the cursor back so the winner is pulled again); rejected kept, dead after 5 | Push behaviour |
| `src/pull.ts` | `pullChanges` (4.4.6): 500 a page by cursor, stored page by page, but a first pull whole; a newer pending local change wins; `hasPulled`: a first pull has finished (HOME-U-001) | Pull behaviour, "not fetched yet" against "none" |
| `src/timestamps.ts` | `timestampMicros`: `client_updated_at` to the microsecond, as Postgres compares it | Comparing change times |
| `src/status.ts` | `syncChip` (4.4.8): saved, saving, offline (also when the browser counts as online and the server is out of reach, SYNC-201), problem (SYNC-204) | The header chip |
| `src/engine.ts` | `createSyncEngine` (4.4.7): start, focus, `online`, 60 seconds while visible, 2 seconds after the last write (its own, or another engine's: `changed()`), at once when the tab is hidden; one run at a time; `browserEnvironment()` | When sync runs, SYNC-201 and SYNC-202 |
| `src/watch.ts` | `watchRow`: a row now and after each change, in any tab (Dexie's `liveQuery`); `watchRows`: a list by one of the device's indexes and any of its values (a term's subjects, a day's or several subjects' marks), deleted rows left out. `watchMeta`: a number the app keeps on this device alone. All also say whether a first pull has finished, so "none" isn't taken for "not fetched yet"; reading only | A screen follows a row or a list |
| `src/sign-out.ts` | `prepareSignOut` (final push, SYNC-205), `clearLocalData` (deletes the user's database, or rejects with `UnsyncedError` when it holds more than the student agreed to lose) | Sign-out |
| `src/transport.ts` | `SyncTransport`, `createRpcTransport` (Supabase `rpc()`, only with the session of the database's own student: SYNC-202 otherwise, 4.4.9; a session that only couldn't be refreshed is SYNC-201), `TransportError` | Talking to the server |
| `src/test-support/` | `FakeSyncServer` with the SQL rules (also exported, as fake-server: the integration tests hold it to the real server's answers, ADR-0038), test rows and databases, and `old-releases.ts`, engines that work as those of releases 0.1.1 and 0.2.0 do (also exported, as old-releases: an open tab of one, or a rollback, shares the device database with this version; not in coverage) | Writing a test |
| `src/*.test.ts` | Vitest with `fake-indexeddb` (set up in `vitest.config.js`), 90% coverage gate (14.1) | Changing any of the above |

## Rules

- Rows travel as JSON keyed by column name, the shape `sync_pull` returns. Keys left out keep
  their stored value on the server.
- A local write always goes through `saveRow` or `deleteRow` (through the engine's `save` and
  `remove`, which also schedule the push). Never write a synced Dexie table directly.
- Pulled rows aren't parsed again, and are stored whole; only local writes are parsed with the
  strict schemas. A table this version doesn't know is skipped.
- So a new synced table, or a new column the app starts to use, takes a new Dexie version that only
  adds, and one more on `SYNC_VERSION`: the cursor and the sync lock get new names, so the pull
  starts again at 0 and this version's tabs sync beside an older one's. Never reuse the old cursor
  or reset it in an upgrade: a tab still on an older release skips the new rows and moves its own
  cursor past them, on the same upgraded database.
- A rollback brings this version back to a device that a newer one used (15.7). So never reach a
  table by an entry's name without `isSyncTable` first (a throw there stops the sync for good, as
  in 0.1.1), and leave a stored column that `isColumn` doesn't know out of a save.
- Compare change times with `timestampMicros`, never `Date.parse` (the server writes 6 digits).
- `stop()` the engine and `await idle()` before closing or deleting its database.
- A replayed op is answered "applied" whatever its first answer was, so push.ts marks entries
  `unanswered` before the call and refetches after an "applied" on a marked one (`sent` is 0.1.1's
  name for it: read it, never set it).
- One change that the server can't read (a NUL in its text) has it refuse the whole call. So a push
  goes up without such characters, and one that is refused whole goes again in halves, until that
  change alone is refused (`transport.ts`). Only answers about what was sent count for that: a fault
  of the server's own refuses no change.
- Error codes, not words: the chip and banners take their text from `apps/web/messages/en.json`.
- Tests that use timers fake only `setTimeout` and `setInterval`: IndexedDB runs on
  `setImmediate`, which must stay real.
