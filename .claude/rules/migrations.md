---
paths:
  - 'supabase/migrations/**'
  - 'supabase/tests/**'
---

# Migrations and database tests

- Every database change is a new file from `supabase migration new <name>`. Never edit a
  migration that's already on `main`: fix forward with a new one (0.4 rule 6, 15.4).
- Backward compatible with the deployed web version: expand now, contract in a later release
  (15.4). A destructive change needs a written rollback plan in the PR and a backup first (15.7).
- Every table lives in `public` with RLS enabled in the same migration (SEC-S-003), has
  `created_at timestamptz not null default now()`, and limits text with
  `check (char_length(col) <= N)` (section 6).
- Policies follow the 6.7 table, and every new table gets a row there. No `true` policies (the
  one reviewed exception is `feature_flags_select_all`, listed in
  `supabase/tests/000_rls_coverage.test.sql`); the default is deny. Personal tables (6.4) get a select policy on `user_id = auth.uid()` and no
  write policy for `authenticated`: writes go through `sync_push` (4.4.5).
- Synced tables have the 4.4.2 row shape: `id uuid`, `user_id`, `client_updated_at`,
  `updated_at` and `sync_seq` (set by trigger from `sync_seq_global`), `deleted_at` (soft delete).
- Grants are explicit, because auto-grant is off (the base migration revokes the defaults, the
  service role's included): grant only what each 6.7 row needs, with column-level
  `grant update (...)` where 6.7 says so (`profiles`), and grant the service role what internal
  jobs need. New functions get no `execute` by default: grant it to the roles that call them.
  A table using `set_sync_seq` also needs `usage` on `sync_seq_global` for each role that writes it.
- Role checks in policies go inside `(select public.has_platform_role(...))`, so Postgres runs them
  once per query.
- RPCs (4.6): `security definer`, `set search_path = public`, the permission check first, no
  `execute` of strings built from input (SEC-S-008), indexes per 6.8 for every lookup. A read-only
  RPC that needs no extra rights runs as the caller (`security invoker`, like `sync_pull`), so RLS
  applies as well.
- Synced tables change only through `sync_push`, which holds the user's advisory lock. Their
  foreign keys restrict deletes, never cascade or set null, so no other writer hands out a
  `sync_seq` behind a device's cursor (4.4.5). An error of class 22 out of it (`22023`, `22P02`)
  means that the call can't be read: the device then finds the change that can't be and, after five
  tries, sets it aside (SYNC-204). So raise one only about the shape of the call, never for a fault
  of the server's own.
- pgTAP in `supabase/tests/` for every policy: owner allowed, another user denied, anonymous
  denied, each relevant role (6.7). RPCs and triggers get allow and deny cases too.
- Check locally with `supabase db reset` then `supabase test db`. Never run `supabase link`,
  `db push`, `--linked` or `--remote`: staging gets migrations from CI on merge, production from
  the Release workflow (15.4).
