# 12. Dashboard-only gaps

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). These settings live only in a
service's dashboard, so nothing in the repository proves them. "Believed" is what the old account's
notes and STATUS.md say; the Owner should confirm or correct each line before switching. Never
write a value here: only whether it exists and where.

## GitHub

- [ ] Repository secret `VERCEL_AUTOMATION_BYPASS_SECRET` exists and matches Vercel's current
  bypass secret. Believed: set 12 Dec.
- [ ] Repository variables `SUPABASE_STAGING_URL`, `SUPABASE_STAGING_PUBLISHABLE_KEY`,
  `SUPABASE_PRODUCTION_URL`, `SUPABASE_PRODUCTION_PUBLISHABLE_KEY`. Believed: set 12 Dec.
- [ ] Environment `staging`: does it exist, and does it have `SUPABASE_DB_URL` and
  `SUPABASE_ACCESS_TOKEN`? Believed: missing (this blocks staging migrations). Any protection
  rules on it?
- [ ] Environment `production`: exists or not? Believed: not yet.
- [ ] Branch protection on `main`: the six required checks are confirmed (14 Dec). Not visible
  from here: required approvals count, linear history and "include administrators" (believed on),
  force-push and deletion blocked.
- [ ] Allowed merge methods (believed squash) and "automatically delete head branches".
- [ ] Actions settings: default workflow token permissions, fork PR approval policy.
- [ ] Dependabot alerts and security updates on (believed on since 12 Dec; 7 alerts on 14 Dec).
- [ ] Installed GitHub Apps: Vercel and Claude, and which repositories each can reach.
- [ ] Who has write access (collaborators), since only writers can trigger `repository_dispatch`.
- [ ] The private `attendo-backups` repository: believed not created yet.

## Vercel

- [ ] Production Branch: believed `main` (must become `production` before Stage 1 goes live).
- [ ] Node.js version: believed 26.x. Framework preset and Root Directory `./` (the root
  `vercel.json` overrides the build settings).
- [ ] Deployment Protection: Vercel Authentication on previews (believed on); production public.
- [ ] "Protection Bypass for Automation" secret exists (believed: created 12 Dec).
- [ ] Git settings: repository_dispatch events on (believed on 12 Dec); fork PR previews need
  authorisation (must stay so).
- [ ] "Automatically expose System Environment Variables" on.
- [ ] The environment variables and their environments match [04-vercel.md](04-vercel.md).
- [ ] Web Analytics or Speed Insights: on or off? The CSP allows Vercel's analytics script host.
- [ ] Function region `bom1` shows in the project; any Fluid compute or function duration
  overrides.
- [ ] Which Vercel team owns the project, and that the new Owner session can reach it.

## Cloudflare

- [ ] The Turnstile widget lives in the Owner's main account; its mode (Managed, Non-interactive
  or Invisible) and its hostnames (believed: the production `vercel.app` host and `localhost`).
- [ ] Nothing else on Cloudflare: no DNS zone, WAF, cache rules, Workers or R2 (believed none).

## Supabase (check both `attendo-staging` and `attendo-prod`)

- [ ] Both projects active, not paused.
- [ ] Authentication, URL configuration: Site URL (believed the production address) and redirect
  URLs (believed only `http://localhost:3000/**`).
- [ ] Providers: Email on; "Confirm email" on or off; Google off (believed).
- [ ] SMTP: believed Supabase's default sender (custom SMTP not set).
- [ ] Email OTP and link expiry, refresh-token rotation, "Secure password change", auth rate
  limits, email templates (believed defaults).
- [ ] MFA: TOTP enabled or not.
- [ ] JWT signing keys: legacy shared secret or asymmetric (believed legacy; asymmetric is a
  to-do).
- [ ] API keys: which are in use (believed the new publishable key in Vercel), and whether the
  legacy anon and service_role keys are still enabled.
- [ ] Data API: exposed schemas; "Grant API access to new tables automatically" off; "Enable RLS
  on new tables automatically" on.
- [ ] Database: hosted Postgres version; network restrictions; SSL enforcement; the session pooler
  address (for `SUPABASE_DB_URL`).
- [ ] Vault: empty (believed); `pg_cron` and `pg_net` not enabled yet.
- [ ] Storage buckets: none (believed).
- [ ] The database passwords are in the Owner's password manager.

## Upstash

- [ ] Redis database `attendo`, region `ap-south-1`, free plan; eviction setting; daily command
  limit; TLS on.
- [ ] No QStash use (believed none).

## Sentry

- [ ] Organisation `attendo-j2`, project `attendo-web` (Next.js).
- [ ] "Prevent Storing of IP Addresses" on; data scrubbers on.
- [ ] Alert rules and who receives them; inbound filters; spike protection.
- [ ] No auth token created yet (believed).

## Google Cloud and Gmail

- [ ] OAuth consent screen still "Testing"; its test users.
- [ ] OAuth client "Attendo Supabase": JavaScript origins (believed `http://localhost:3000` only;
  the Vercel address is pending) and redirect URIs (believed both Supabase callbacks).
- [ ] The Attendo Gmail account's app password for Supabase SMTP exists (believed created, not yet
  entered in Supabase).

## Not set up yet

- [ ] UptimeRobot (believed: no account yet).
- [ ] The backup age key pair (believed: not made yet).
