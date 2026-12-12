# supabase/

The database: Supabase CLI 3.x config, migrations and pgTAP tests (spec 6, ADR-0005). Read
`.claude/rules/migrations.md` before changing anything here.

| File | What's inside | Open it when |
|---|---|---|
| `config.jsonc` | Local stack settings. Realtime, edge runtime and analytics are off (clarification l); seed files are `seed/*.sql`, switched off until Stage 1 TG4 adds their tables | The local stack won't start, or a service is needed |
| `seed/00_institution_nitt.sql` to `seed/07_nitt_academic_calendar_2027_jan.sql` | The NIT Trichy college pack as idempotent upserts, generated from the CSVs in the root seed folder by `pnpm seed:generate` (spec 6.9); never edit by hand | A seed row looks wrong: fix the CSV and regenerate |
| `migrations/20261211000000_base.sql` | Stage 0 base: extensions, 6.0 enums, `sync_seq_global`, `set_updated_at` and `set_sync_seq`, `profiles` with the sign-up trigger and friend codes, `platform_roles` and `has_platform_role()`, insert-only `audit_log` and the `audit_log_actions` view, `feature_flags`, `job_runs`, `health()`, RLS and explicit grants | Any question about the base schema; never edit it, add a new migration |
| `tests/000_rls_coverage.test.sql` | SEC-S-003 and 4.6 checks over every object in `public`: RLS on, a policy per table, no `true` policy outside the reviewed list, definer functions set `search_path`, anon executes only `health()` | A new table, view or function fails CI |
| `tests/010_profiles.test.sql` | The sign-up trigger (names, consent, friend codes), profile RLS and the column-level update grant | Sign-up or profile rules |
| `tests/020_platform_roles.test.sql` | Role visibility and `has_platform_role()` | Staff roles |
| `tests/030_audit_log.test.sql` | Insert-only audit log, admin and developer access | Audit logging |
| `tests/040_flags_jobs_health.test.sql` | Feature flags, job runs and `health()` | Flags, jobs, the /api/health route |
| `tests/050_role_matrix.test.sql` | Every platform role against every table and view: reads, flag writes, no edits to other profiles | A new staff role or a policy that names roles |

## Commands (run from the repository root)

- `pnpm exec supabase start -x realtime,storage-api,imgproxy,kong,mailpit,postgrest,studio,edge-runtime,logflare,vector,supavisor`
  starts the database and Auth only (Docker). Drop `-x ...` to get Studio and the API too.
- `pnpm exec supabase db reset` applies every migration from scratch; `pnpm exec supabase test db`
  runs pgTAP; `pnpm db:types` regenerates `packages/db/src/types.gen.ts` (CI fails on drift).
- New migration: `pnpm exec supabase migration new <name>`. Never `link`, `db push`, `--linked`
  or `--remote` from a session: staging gets migrations from `.github/workflows/db-staging.yml`.

## Rules

- Sign-up metadata keys (`options.data` in `supabase.auth.signUp`) are read only by
  `handle_new_user`: `display_name`, `age_confirmed` (JSON boolean `true`) and `terms_version`.
  Google sign-ups bring `full_name` and no consent.
- `has_platform_role('admin', 'super_admin')` is the only way a policy checks a staff role.
- The one reviewed `true` policy is `feature_flags_select_all` (6.7: everyone reads flags). Any
  other `true` policy fails `000_rls_coverage.test.sql`.
- Tests switch users with `set local role authenticated` and `request.jwt.claims`, inside one
  transaction that rolls back.
