# 6. Supabase: database and sign-in

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). Rules for any change here:
`supabase/CLAUDE.md` and `.claude/rules/migrations.md`. Why: ADR-0005, ADR-0007, ADR-0008.

## Projects

- Organisation `Attendo`, Free plan, two projects in South Asia (Mumbai), `ap-south-1`:
  `attendo-staging` (Vercel Preview and Development) and `attendo-prod` (Vercel Production).
- Created with: no GitHub integration, Data API on, "Grant API access to new tables automatically"
  off (migrations grant access explicitly), "Enable RLS on new tables automatically" on.
- Staging has Stage 1's migrations and the college pack since 18 Dec 2026 (`db-staging.yml`).
  **Production has no migrations yet:** it gets them from release 0.1.0.
- Free projects pause after 7 days idle. `keep-alive.yml` queries both every third day.
  `docs/runbooks/supabase-paused.md` covers a pause.

## Schema and migration workflow

- Migrations live in `supabase/migrations/`: `20261211000000_base.sql` (Stage 0),
  `20261212003819_academics.sql` and `20261212044134_sync.sql` (Stage 1). Never edit one that is on
  `main` (the guard hook blocks it); add a new one with `pnpm exec supabase migration new <name>`.
- Locally (Docker): `pnpm exec supabase start`, `pnpm exec supabase db reset` (migrations, then
  the seed in `supabase/seed/`), `pnpm exec supabase test db` (pgTAP in `supabase/tests/`),
  `pnpm db:types` (regenerates `packages/db/src/types.gen.ts`; CI fails on drift).
- Seed SQL is generated from the CSVs in `seed/` by `pnpm seed:generate`. Never hand-edit
  `supabase/seed/`.
- Never run `supabase link`, `db push`, `--linked`, `--remote` or `--db-url` from a session (denied
  in `.claude/settings.json`). Staging gets migrations and seed only from `db-staging.yml`;
  production will get them from the Release workflow.
- In a Claude cloud container, `supabase start` can't pull the PostgREST image (Docker Hub rate
  limits, blocked blob hosts), so there is no local REST API there. CI's `db` job runs the database
  and Auth only.

## Row Level Security

- RLS is on for every table, each table has a policy, and `000_rls_coverage.test.sql` fails CI on a
  table without one, on any `true` policy other than `feature_flags_select_all`, and on a definer
  function without `SET search_path`.
- Every RPC is `SECURITY DEFINER`, checks permission first and sets `search_path`.
- Staff checks only through `has_platform_role(...)`; pack edits through `is_pack_editor()`, which
  also needs an `aal2` (second-factor) session. The caller's college only through
  `current_institution_id()`.
- Synced tables (`subjects`, `user_preferences`) are select-only for their owner; writes go only
  through `sync_push`, which takes an advisory lock and writes the op log `sync_applied_ops`.
  Foreign keys on synced tables must RESTRICT (no cascades). Rows travel as JSON keyed by column
  name.

## Auth

- Email and password, plus "Continue with Google" on the auth pages (ADR-0006, TG8). The
  dashboard check on 14 Dec found the Google provider **on** in both projects, using the "Attendo
  Supabase" client from the Attendo Gmail account's Cloud project, whose sign-in screen is still in
  "Testing" (only test users get through). Publish it before real users arrive
  ([12-dashboard-gaps.md](12-dashboard-gaps.md)).
- URL configuration: production's Site URL is the production `vercel.app` address, and since 23 Dec
  2026 its redirect allow-list is that address's `/**` pattern alone (spec 15.4). Staging's Site
  URL is `https://attendo-staging.vercel.app`, and its list has that address, every preview and
  `http://localhost:3000/**` (ADR-0033).
- On in both since 17 Dec 2026: custom SMTP through the Attendo Gmail (its App password since 23
  Dec; production sends up to 100 emails an hour, staging 30), confirm email, OTP and link expiry
  of 3600 s, refresh-token rotation. Since 23 Dec 2026 the sign-up and reset emails are the ones
  in `supabase/templates/`, copied into both projects by hand (`supabase/CLAUDE.md`), and "Secure
  password change" is on: a password change needs a sign-in from the last 24 hours.
- Auth rate limits, both since 23 Dec 2026, per IP address and 5 minutes: 600 sign-ins and token
  refreshes (default 150), 150 sign-ups, resets, resends and user updates (30), 150 token
  verifications (30). Every server action and email link reaches Supabase from Vercel's addresses,
  which all students share; the limits per student are Upstash's ([07](07-upstash.md)).
- Session cookies: 30 days, `SameSite=Lax`, `Secure` off localhost, readable by the browser
  (not HttpOnly; ADR-0029). `@supabase/ssr` 0.12.7 forces a 400-day max age, so every client's
  `setAll` applies the app's own lifetime (`apps/web/src/lib/supabase/cookies.ts`).
- JWT signing keys are already asymmetric (ECC P-256) in both projects, with the old HS256
  secret kept as "previous" (dashboard check, 14 Dec), so `getClaims` can verify locally. Supabase
  retires legacy API keys in early 2027; the app uses the publishable key already.
- MFA (TOTP) enrolment arrives in Stage 4; until then nobody can open `/console`.

## Not used yet

- Edge Functions: none (`edge_runtime` off in `supabase/config.jsonc`). Server code runs on Vercel.
- Realtime: off.
- Storage: no buckets yet. The spec plans an `avatars` bucket (public read, owner write).
- `pg_cron` and `pg_net`: planned for Stage 5 to call `/api/internal/tick` every minute with
  `CRON_SECRET` from Vault (ADR-0010).
- The service-role key: not in Vercel yet. When it arrives it may be used only in
  `apps/web/src/server/internal/**` (rule 4, SEC-S-011).

## Backups

`backup-reusable.yml` makes an age-encrypted `pg_dump`. It is called from a private
`attendo-backups` repository that the Owner hasn't created yet, with the public key in
`BACKUP_AGE_PUBLIC_KEY` and the private key kept offline. Then the restore drill
(`docs/runbooks/restore.md`) closes Stage 0's TG19.
