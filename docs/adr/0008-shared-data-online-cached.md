# ADR-0008: Shared data is online, cached for offline reading

- Status: Accepted
- Date: 2026-12-10

## Context

Shared data has many readers and, often, several writers: college packs (6.2), class groups with
their timetables, changes and announcements (6.3), and friends (6.5). Writes to it need
permission checks against other users' rows (section 7, 6.7), and a class rep's cancellation
must reach the whole class quickly. Students still need to read their timetable and group
changes when offline.

## Decision

- Shared data is read and written online, through `supabase-js` with RLS, or through
  `SECURITY DEFINER` RPCs where a write touches other users' rows (4.6).
- Reads go through TanStack Query, persisted to IndexedDB with
  `@tanstack/react-query-persist-client` and a small persister written in `packages/sync` (3.3),
  so the last copy is readable offline.
- Freshness follows PERF-N-008: `staleTime` 60 seconds for class groups, 24 hours for college
  packs, refreshed in the background (stale-while-revalidate).
- Writes to shared data need a connection and are never queued in the outbox. Each feature's
  offline state for those actions is specified with the feature.
- The service worker never caches Supabase or `/api/*` requests; data caching belongs to TanStack
  Query and Dexie only (4.8).

## Consequences

- Permission checks happen once, on the server, at the moment of the write, so there's no stale
  permission to reconcile later.
- Students see shared data offline, as of their last online visit, so it may be a little out of
  date.
- A class rep can't post a change while offline. That keeps the class from seeing changes in the
  wrong order.
- Two caching systems exist side by side (Dexie for personal data, the Query cache for shared
  data). `packages/sync` owns both, which keeps the split in one place.

## Alternatives considered

- Syncing shared data through the outbox as well: multi-writer conflicts, and permission checks
  that can fail long after the user acted.
- Supabase Realtime subscriptions: live updates aren't needed at this scale, and realtime is off
  (clarification l); push notifications cover urgent changes (ADR-0010).
- No offline cache for shared data: the timetable would be unusable without a connection.
