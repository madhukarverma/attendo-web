# 12. Dashboard-only gaps

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). These settings live only in a
service's dashboard, so nothing in the repository proves them. On 14 Dec 2026 the old account read
each one in the Owner's Chrome (read only, no value copied). `[x]` = checked, with what the
dashboard showed. `[ ]` = still open, with why. Never write a value here: only whether it exists
and where.

## GitHub

- [x] Repository secret `VERCEL_AUTOMATION_BYPASS_SECRET`: exists (the only repository secret).
  Whether it still matches Vercel's bypass secret can only be proved by a passing preview check.
- [x] Repository variables: `SUPABASE_STAGING_URL`, `SUPABASE_STAGING_PUBLISHABLE_KEY`,
  `SUPABASE_PRODUCTION_URL`, `SUPABASE_PRODUCTION_PUBLISHABLE_KEY`. All four exist.
- [x] Environment `staging`: exists, but has **no secrets and no variables**, no required
  reviewers or wait timer, no branch restriction. So `SUPABASE_DB_URL` and `SUPABASE_ACCESS_TOKEN`
  are missing, and staging migrations still don't run (Owner step).
- [x] Environment `production`: does not exist yet.
- [x] Branch protection on `main`: 6 required checks (`ci`, `db`, `security`,
  `pr (title, IDs, changeset)`, `web (build and smoke)`, `preview (headers and Lighthouse)`), not
  strict (branch need not be up to date), 0 required approvals, linear history on, include
  administrators on, force-push and deletion blocked, signed commits off. No rulesets.
- [x] Merge methods: squash, merge commit and rebase all allowed (the build only squashes);
  "automatically delete head branches" off; auto-merge off.
- [x] Actions: all actions allowed (no SHA-pinning rule in settings; the workflows pin SHAs
  themselves); default token read-only; Actions can't create or approve PRs; fork PRs need
  approval for all outside contributors; logs kept 90 days.
- [x] Security: Dependabot security updates on, secret scanning on, push protection on (both are
  free only while the repository is public). 7 open Dependabot alerts (6 medium, 1 low) on 14 Dec.
- [x] Installed GitHub Apps on this repository: Claude (all repositories of the account),
  Vercel (this repository only), Supabase (this repository only). No webhooks, no deploy keys, no
  Dependabot secrets.
- [x] Collaborators: none. Only the owner account can push, merge or trigger
  `repository_dispatch`.
- [x] The private `attendo-backups` repository: not created yet.
- [x] Repository visibility: public until the account move, then switched to private on the
  Owner's request (14 Dec). What that changes, and how to undo it: [03-github.md](03-github.md).

## Vercel

- [x] Project `attendo-web` under the Owner's Hobby team; Git connected to this repository.
- [x] Production Branch: `main` (must become `production` before Stage 1 goes live). Preview =
  all other branches. No custom domains; production is the `vercel.app` address.
- [x] Node.js 26.x. Framework preset "Other", Root Directory empty (repository root), build,
  output, install and dev commands not overridden in the dashboard (the root `vercel.json` sets
  them). "Include files outside the root directory" on; "skip deployments when there are no
  changes to the root directory" on. Build machine Basic; on-demand concurrent builds off.
- [x] Deployment Protection: Vercel Authentication on, "Standard Protection" (previews need a
  Vercel login, production is public). Password protection and trusted IPs off.
- [x] "Protection Bypass for Automation": one secret exists, labelled for the GitHub Actions
  preview check.
- [x] Git settings: pull request comments on, commit comments off, `deployment_status` events
  off, `repository_dispatch` events on, commit status on, Git LFS off.
- [x] Security: Git Fork Protection on (fork PRs need a team member's approval before they
  deploy); Build Logs and Source Protection on.
- [x] "Automatically expose System Environment Variables" on.
- [x] Environment variables (names and environments only): `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` once for Production (prod project) and once for all
  pre-production (staging project); `NEXT_PUBLIC_SENTRY_DSN` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
  for all environments; `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` and
  `TURNSTILE_SECRET_KEY` set separately for Production, Preview and Development. Not set:
  `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, any service-role key. Matches
  [04-vercel.md](04-vercel.md).
- [x] Web Analytics off (the dashboard offers "Enable"). Speed Insights: not confirmed.
- [x] Functions: Fluid compute on; CPU Standard. The dashboard region shows `iad1` marked
  "Overridden": `vercel.json` sets `bom1`, which wins.

## Cloudflare

- [x] Turnstile: one widget, "Attendo", in the Owner's main account; Managed mode, no
  pre-clearance, 2 hostnames (believed the production `vercel.app` address and `localhost`; the
  names weren't listed on the overview). Cloudflare notes siteverify hasn't been called yet: no
  real sign-up has happened (the production database has no tables).
- [x] Nothing else: no domains (the account home offers "Add a domain"), so no DNS, WAF, cache
  rules or Workers for Attendo.

## Supabase (organisation "Attendo", free plan, `attendo-prod` and `attendo-staging`)

- [x] Both projects active (not paused) on 14 Dec. Region ap-south-1 (Mumbai), Nano compute.
- [x] Both: Site URL = the production `vercel.app` address; redirect URLs = only
  `http://localhost:3000/**`. Preview hosts are not allowed yet (needed for preview sign-ups).
- [x] Both: Email provider on, "Confirm email" on, sign-ups allowed, anonymous sign-ins off,
  manual linking off. **Google provider is ON in both** (earlier notes said off). Which Google
  OAuth client it uses was not opened; see Google Cloud below.
- [x] SMTP: custom SMTP off (Supabase's default sender, with its low hourly email limit).
- [x] MFA: TOTP (authenticator app) enabled for enrol and verify; SMS MFA off (paid only).
- [x] JWT signing keys: **current key is ECC (P-256), asymmetric**; the old HS256 shared secret
  is kept as "previous" to verify older tokens. Staging also has a standby key. (Earlier notes
  said legacy; this is already done.)
- [x] API keys: a publishable key and a secret key named "default" exist on prod. Supabase warns
  that legacy API keys retire in early 2027: the app already uses the publishable key; check that
  nothing uses the legacy anon or service_role keys before then.
- [x] Data API enabled (prod). Exposed schemas not read.
- [x] Database (prod): SSL enforcement **off**; no network restrictions (all IPs allowed);
  connection logging off.
- [x] Migrations: staging shows "Run your first migration" (no migrations applied). Production
  likewise has none (from `/api/health`).
- [x] Integrations: neither project is connected to a GitHub repository or to Vercel, although
  the Supabase GitHub App is installed on this repository (unused).
- [ ] Auth details not opened: OTP and link expiry, refresh-token rotation, "Secure password
  change", auth rate limits, email templates (believed defaults); Vault, `pg_cron`, `pg_net`,
  storage buckets (believed none); hosted Postgres version.
- [ ] The database passwords are in the Owner's password manager (only the Owner can confirm).

## Upstash

- [x] Redis database `attendo`, AWS ap-south-1, Free tier, in the Owner's personal Upstash
  account; 0 commands in the current period. No QStash use.
- [ ] Eviction setting, daily command limit, TLS (believed on): not opened.

## Sentry

- [x] Organisation `attendo-j2`, project `attendo-web`.
- [x] Project privacy: data scrubber on, default scrubbers on, "Prevent Storing of IP Addresses"
  on. Organisation level doesn't force these (and doesn't require 2FA for members).
- [x] One monitor: the default "Error Monitor" for `attendo-web`, no assignee.
- [x] No organisation auth tokens exist.
- [ ] Inbound filters and spike protection: not opened.

## Google Cloud and Gmail

- [x] The Google account signed in to the Owner's Chrome has a Cloud project "Attendo" (Firebase
  linked, made 12 Nov 2026 for the earlier Android app), publishing status "In production",
  External, 0 of 100 user cap. Its OAuth clients: two Android clients and one auto-created Web
  client. No client named "Attendo Supabase" was found under this account.
- [ ] Which Google account owns the OAuth client that Supabase's Google provider uses, and that
  client's JavaScript origins and redirect URIs. Open Supabase, Authentication, Sign In /
  Providers, Google, read the client ID's number prefix, and match it to the Cloud project. Google
  sign-in is a Stage 1 feature still to build, so this is not urgent.
- [ ] The Attendo Gmail account's app password for Supabase SMTP (believed created, not entered
  in Supabase; custom SMTP is off).

## Not set up yet

- [ ] UptimeRobot (believed: no account yet).
- [ ] The backup age key pair (believed: not made yet).
