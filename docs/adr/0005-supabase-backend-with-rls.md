# ADR-0005: Supabase as the backend, with Row Level Security on every table

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo needs a relational database (the data model in section 6 has many linked tables), sign-in
(ADR-0006), file storage for avatars (8.12), scheduled jobs (ADR-0010) and a way for the browser
to read data safely without a custom API for every screen (4.6). It must be free (ADR-0002) and
close to India (3.2).

## Decision

- Supabase provides Postgres, Auth, Storage and pg_cron (with pg_net), on the Free plan, in
  region `ap-south-1` (Mumbai). There are two projects: `attendo-staging` (previews and `main`)
  and `attendo-prod` (3.2, 15.4). Local development uses `supabase start` in Docker.
- Row Level Security is enabled on every table, with the policies in 6.7 and pgTAP tests for
  them (`supabase test db`). The browser talks to Postgres only through `supabase-js` with the
  user's session (4.6).
- Personal tables have no write policies: every write goes through the `sync_push` RPC (4.4.5).
  Multi-step writes and writes that touch another user's rows go through `SECURITY DEFINER`
  RPCs that check permissions first and set `search_path = public` (4.6).
- The service-role key is used only in `apps/web/src/server/internal/**` (rule 0.4.4, SEC-S-011).
- Schema changes are forward-only migration files in `supabase/migrations/` (rule 0.4.6).
- The Supabase CLI is pinned to 3.x, not the 2.x in the 3.3 table (decision D1): 2.x has had no
  release since 3.0.0, and v3 targets the local stack by default and needs `--yes` for hosted
  changes, so a stray command can't touch staging or production. See
  [ADR-0021](0021-pinned-versions.md).

## Consequences

- One managed service covers four needs, so there's less to secure and monitor.
- Access rules live next to the data and are tested in SQL, so a missed check in app code can't
  leak another student's rows (SEC-S-004 re-checks in code as well).
- Free-plan limits apply: a project pauses after 7 days without activity (the keep-alive in
  OPS-N-007 prevents it), there's no point-in-time recovery (weekly backups, 16.4), and database
  size, storage and monthly active users are capped (watched by OPS-N-006).
- Realtime, the edge runtime and analytics are switched off locally (clarification l), and Edge
  Functions are unused in v1 (`supabase/functions/` is reserved).
- RLS policies and RPCs add SQL that must be reviewed carefully: any change beyond the spec needs
  the Owner (0.5).

## Alternatives considered

- Firebase: a document store fits the relational model poorly, and its security rules aren't SQL.
- Neon or another hosted Postgres, plus a separate auth service: more services and keys for the
  same result.
- A custom API server: more code to write and secure, and a server to run (ADR-0022).
