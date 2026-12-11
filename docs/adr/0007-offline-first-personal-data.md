# ADR-0007: Personal data is offline-first, synced through the protocol in 4.4

- Status: Accepted
- Date: 2026-12-10

## Context

Students mark attendance in classrooms and corridors where the connection is often weak or gone.
A tap must respond within 100 ms (PERF-N-004), Home must be usable within 1 second from a warm
start (PERF-N-005), and a mark must never be lost. Personal data (spec 4.4.1: subjects, marks,
timetable slots, events, grades, focus sessions, habits, board, reminders, syllabus progress,
preferences) belongs to one user, so two writers rarely touch the same row at once.

## Decision

- Personal data is written to IndexedDB first, through Dexie (`packages/sync`), and the UI reads
  from there (4.4.4).
- Each write appends an entry to an outbox. A push sends up to 100 entries to the `sync_push`
  RPC, which is idempotent (`sync_applied_ops`), serialises a user's pushes with an advisory lock,
  and applies last-writer-wins on `client_updated_at`, clamped to 5 minutes in the future (4.4.5).
- A pull fetches rows with `sync_seq` greater than the stored cursor, deleted rows included, in
  pages of 500 (4.4.6).
- IDs are made on the device: UUID v7 for new rows, UUID v5 from the natural key for marks, habit
  check-ins and syllabus progress, so two offline devices create the same row (4.4.3).
- Deletes are soft (`deleted_at`), so they sync.
- Sync runs after sign-in, on start, focus and `online`, every 60 seconds while visible, 2 seconds
  after a write, and in Background Sync where supported (4.4.7). A status chip shows its state and
  never blocks the UI (4.4.8).

## Consequences

- Marking attendance works the same online and offline, and feels instant.
- Conflicts resolve per row: if two devices edit the same row offline, the later edit wins
  whole, and the earlier one is lost. That's acceptable for single-user data.
- The sync engine is the most delicate code in the app. It's covered by unit tests with
  `fake-indexeddb`, pgTAP tests for both RPCs and a Playwright offline test (4.4.10).
- Data stays on the device until pushed. Sign-out warns about unsynced changes (SYNC-205) and
  then clears local data (4.4.9).
- Personal tables have no direct write policies, so every write path must use `sync_push`.

## Alternatives considered

- Online only with optimistic UI: marks made offline would fail or be lost.
- CRDT libraries (Yjs, Automerge): merge field by field, but heavy, not in 3.3, and unnecessary
  for one writer.
- Hosted sync services (PowerSync, ElectricSQL, Replicache): another vendor, and the free tiers
  are limited or changing.
