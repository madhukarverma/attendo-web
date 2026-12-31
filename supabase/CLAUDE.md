# supabase/

The database: Supabase CLI 3.x config, migrations and pgTAP tests (spec 6, ADR-0005). Read
`.claude/rules/migrations.md` before changing anything here.

| File | What's inside | Open it when |
|---|---|---|
| `config.jsonc` | Local stack settings. Realtime, edge runtime and analytics are off (clarification l); seed files are `seed/*.sql`, loaded by `db reset` and by a first `supabase start`; Auth confirms emails, sends its links back to `pnpm dev` and the Playwright server, and answers a sign-up with an address that has an account as the hosted projects do (the journeys, TG15) | The local stack won't start, or a service is needed |
| `templates/confirmation.html`, `templates/recovery.html` | The two auth emails, sign-up and password reset; `config.jsonc` names them with their subjects. Their link is the app's callback page on the project's Site URL plus a token hash, so it works for its whole hour in any browser (Supabase's default link needs the browser that asked, within 5 minutes) | The text, look or link of an auth email; see the rule below |
| `seed/00_institution_nitt.sql` to `seed/07_nitt_academic_calendar_2027_jan.sql` | The NIT Trichy college pack as idempotent upserts, generated from the CSVs in the root seed folder by `pnpm seed:generate` (spec 6.9); never edit by hand. The db-staging workflow applies them after migrations | A seed row looks wrong: fix the CSV and regenerate |
| `migrations/20261211000000_base.sql` | Stage 0 base: extensions, 6.0 enums, `sync_seq_global`, `set_updated_at` and `set_sync_seq`, `profiles` with the sign-up trigger and friend codes, `platform_roles` and `has_platform_role()`, insert-only `audit_log` and the `audit_log_actions` view, `feature_flags`, `job_runs`, `health()`, RLS and explicit grants | Any question about the base schema; never edit it, add a new migration |
| `migrations/20261212003819_academics.sql` | Stage 1 TG4: the 6.2 college pack tables with their checks, the calendar index, the `profiles` links to the pack, `current_institution_id()`, `is_pack_editor()`, RLS (students read published rows of their own college, anyone signed in reads active colleges, maintainer and above read everything and edit from an aal2 session), and the RPCs `set_academic_context` and `record_consent` | The pack's tables, who can read them, onboarding's saved college, programme and term |
| `migrations/20261212044134_sync.sql` | Stage 1 TG5: the synced tables `subjects` and `user_preferences` (theme default `system`, D3), the op log `sync_applied_ops` (RLS on, no policy, no grants), select-only RLS on own rows, and the RPCs `sync_push` (advisory lock, op log, 5-minute clock clamp, last writer wins, SYNC-203, the programme check on links, at most 100 ops), `sync_pull` (by `sync_seq`, at most 500 rows), `complete_onboarding` and `purge_sync_applied_ops` (service role only). Per-table helpers `sync_apply_subject` and `sync_apply_user_preferences`: a new synced table adds one helper and a branch in `sync_apply_op` and `sync_pull`, whose newest versions are in the last migration that added one. Subjects' pack links restrict deletes | Syncing personal data, a new synced table, finishing onboarding |
| `migrations/20261224011617_attendance_marks.sql` | Stage 2 TG3: `attendance_marks` (one live row per student, subject and day, 1 or 2 sessions, "No class" always 1), `natural_key_id()` (the 4.4.3 ID in SQL, equal to core's `attendanceMarkId`), and `sync_apply_attendance_mark` with D2's checks: the ID fits the row, the subject is the caller's, no day later than tomorrow at the college (`ATT-301`) | Marks on the server, a mark that won't sync |
| `migrations/20261230225152_timetable_calendar.sql` | Stage 3 TG4: the synced tables `timetable_slots` (whole minutes, which travel as `HH:MM`; `TT-401`) and `personal_events` (2000 to 2099, none of the college's two kinds; `CAL-411`) with their helpers, and the newest `sync_apply_op` and `sync_pull`; `is_home_layout()`, the check on `home_layout`'s fields; `ical_tokens`, a student's calendar link, whose hash can be written but not read back; and `ical_feed(p_token_hash)`, which gives a visitor with that hash the student's feed rows as one JSON value | The timetable or the student's own events on the server, the next synced table, the calendar link, a new Home card |
| `tests/000_rls_coverage.test.sql` | SEC-S-003 and 4.6 checks over every object in `public`: RLS on, a policy per table, no `true` policy outside the reviewed list, definer functions set `search_path`, anon executes only `health()` and `ical_feed()` | A new table, view or function fails CI |
| `tests/010_profiles.test.sql` | The sign-up trigger (names, consent, friend codes), one account per email, profile RLS and the column-level update grant | Sign-up or profile rules |
| `tests/020_platform_roles.test.sql` | Role visibility and `has_platform_role()` | Staff roles |
| `tests/030_audit_log.test.sql` | Insert-only audit log, admin and developer access | Audit logging |
| `tests/040_flags_jobs_health.test.sql` | Feature flags, job runs and `health()` | Flags, jobs, the /api/health route |
| `tests/050_role_matrix.test.sql` | Every platform role against every Stage 0 table and view, and a student's marks, classes, events and calendar link: reads, flag writes, no edits to other profiles (the pack's matrix is in `060`) | A new staff role or a policy that names roles |
| `tests/060_academics.test.sql` | The pack for every role, ACAD-F-001 with a second hidden college, the table checks, and both RPCs' allow and deny cases | College packs, onboarding, the welcome page |
| `tests/070_seed.test.sql` | The seeded pack's counts (spec 6.9), run after CI applies the seed twice | A seed CSV or the generator changes |
| `tests/080_sync.test.sql` | `sync_push` and `sync_pull` (4.4.10): idempotency, last writer wins, stale ops, the clock clamp, other users' rows and IDs, links to another programme, soft deletes, malformed ops, the 100-op and 500-row limits, the advisory lock, paging, preferences defaults, no direct writes; `complete_onboarding`; the purge | Sync rules, a new synced table, onboarding's last step |
| `tests/090_attendance_marks.test.sql` | Marks through `sync_push` and `sync_pull`: core's ID vectors, replays, last writer wins, clearing and marking again, each refusal with its code, "tomorrow" at colleges 25 hours apart, paging over the three tables, no direct writes, deleting an account | Marks, their dates, a refusal's code |
| `tests/100_timetable_calendar.test.sql` | Classes and events through `sync_push` and `sync_pull`: replays, last writer wins, deleting and bringing back, each refusal with its code, another student's subject and IDs, `home_layout`'s fields, paging over the five tables, no direct writes, deleting an account | The timetable, the student's own events, Home's cards, a refusal's code |
| `tests/110_ical_feed.test.sql` | The calendar link: making, replacing and turning it off with one's own session, the hash that can't be read, and `ical_feed()` for a right, a made-up, a replaced and a removed hash, for a student without a term, and with everything that must stay out of it | The calendar link or what a feed is made of |

## Commands (run from the repository root)

- `pnpm exec supabase start -x realtime,storage-api,imgproxy,kong,mailpit,postgrest,studio,edge-runtime,logflare,vector,supavisor`
  starts the database and Auth only (Docker). Drop `-x ...` to get Studio and the API too.
- `pnpm exec supabase db reset` applies every migration from scratch, then the seed; `pnpm exec supabase test db`
  runs pgTAP; `pnpm db:types` regenerates `packages/db/src/types.gen.ts` (CI fails on drift).
- New migration: `pnpm exec supabase migration new <name>`. Never `link`, `db push`, `--linked`
  or `--remote` from a session: staging gets migrations from `.github/workflows/db-staging.yml`.

## Rules

- Sign-up metadata keys (`options.data` in `supabase.auth.signUp`) are read only by
  `handle_new_user`: `display_name`, `age_confirmed` (JSON boolean `true`) and `terms_version`.
  Google sign-ups bring `full_name` and no consent. A fourth, `sign_up`, is the app's own: its
  callback compares it with the browser's cookie (ADR-0037).
- `has_platform_role('admin', 'super_admin')` is the only way a policy checks a staff role
  (`is_pack_editor()` wraps it with the aal2 check for pack edits), and `current_institution_id()`
  the only way a policy reads the caller's college.
- RPC errors use SQLSTATE codes the server action maps: `42501` not signed in, `22023` a choice
  that doesn't fit, `55000` already done (`record_consent`). `sync_push` raises only for the whole
  call (not signed in, not an array, over 100 ops); a refused op comes back as `rejected` with the
  code its helper returns (`ATT-301`), or `SYNC-203`, and the rest of the push still applies.
- Synced rows travel as JSON objects keyed by column name (what `sync_pull` returns); keys a row
  leaves out keep their stored value. A `time` column travels as `HH:MM`.
- `ical_tokens`: name the columns to read, since the hash isn't one of them, and replace a hash with
  an `update`: an upsert would read it (`42501`). `ical_feed` notes when it was read, so call it
  with POST, as `rpc()` does.
- The one reviewed `true` policy is `feature_flags_select_all` (6.7: everyone reads flags). Any
  other `true` policy fails `000_rls_coverage.test.sql`.
- The hosted projects don't read `templates/`: after a change there, set the same subject and body
  by hand in both projects (Authentication › Emails › Templates: "Confirm sign up" and "Reset
  password"). Email clients run no CSS file, so the styles stay inline.
- A link in an auth email starts at `{{ .SiteURL }}` (no slash at the end of that setting), never
  at `{{ .RedirectTo }}`: anyone can ask Supabase Auth for an email to any address, and choose
  that value, so they could put a token of their own into a genuine Attendo email. The app still
  passes a redirect address, which only Supabase's default templates use.
- Tests switch users with `set local role authenticated` and `request.jwt.claims`, inside one
  transaction that rolls back.
