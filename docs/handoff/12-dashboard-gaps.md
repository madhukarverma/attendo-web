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
- [x] Environment `staging`: no required reviewers or wait timer, no branch restriction. It holds
  `SUPABASE_DB_URL` (the Owner reset both database passwords on 18 Dec 2026), so staging gets its
  migrations on each merge. No Supabase access token is needed.
- [x] Environment `production`: made 17 Dec 2026 (protected branches only), holds production's
  `SUPABASE_DB_URL` for the Release workflow.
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
- [x] Repository visibility: public, on purpose (private only during the account move, from
  14 Dec; the Owner settled on 18 Dec 2026 that it stays public): [03-github.md](03-github.md).

## Vercel

- [x] Project `attendo-web` under the Owner's Hobby team; Git connected to this repository.
- [x] Production Branch: `production` (switched from `main` on 17 Dec 2026). Preview = all
  other branches, `main` included. No custom domains; production is the `vercel.app` address,
  and since 23 Dec 2026 `attendo-staging.vercel.app` serves `main`'s newest preview (ADR-0033).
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
  `TURNSTILE_SECRET_KEY` set separately for Production, Preview and Development. Since 23 Dec
  2026 Preview's `TURNSTILE_SECRET_KEY` is the "Attendo staging" widget's, and a
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` row for Preview, branch `main`, holds its sitekey (ADR-0033).
  Not set: `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, any service-role key. Matches
  [04-vercel.md](04-vercel.md).
- [x] Web Analytics off (the dashboard offers "Enable"). Speed Insights: not confirmed.
- [x] Functions: Fluid compute on; CPU Standard. The dashboard region shows `iad1` marked
  "Overridden": `vercel.json` sets `bom1`, which wins.
- [x] Vercel Toolbar (Settings › General), set 17 Dec 2026: Off for pre-production deployments,
  production left at the team default. Vercel injected it into pre-rendered previews despite
  `x-vercel-skip-toolbar`, where the CSP blocks it, which failed the preview check's Lighthouse.

## Cloudflare

- [x] Turnstile: the widget "Attendo", in the Owner's main account; Managed mode, no
  pre-clearance, 2 hostnames (the production `vercel.app` address, where it passes since release
  0.1.0, and believed `localhost`; the names weren't listed on the overview). Since 23 Dec 2026
  also "Attendo staging": Managed, no pre-clearance, `attendo-staging.vercel.app` only (ADR-0033).
  "Attendo" hasn't checked a real sign-up yet: the first one on production proves its secret.
- [x] Nothing else: no domains (the account home offers "Add a domain"), so no DNS, WAF, cache
  rules or Workers for Attendo.

## Supabase (organisation "Attendo", free plan, `attendo-prod` and `attendo-staging`)

- [x] Both projects active (not paused) on 14 Dec. Region ap-south-1 (Mumbai), Nano compute.
- [x] Redirect URLs, both changed on 23 Dec 2026: production's Site URL is its `vercel.app`
  address and its list that address's `/**` alone; staging's Site URL is
  `https://attendo-staging.vercel.app`, and its list has that address, every preview and
  `http://localhost:3000/**` (ADR-0033).
- [x] Both: Email provider on, "Confirm email" on, sign-ups allowed, anonymous sign-ins off,
  manual linking off. **Google provider is ON in both** (earlier notes said off). Both use the same
  Google client, "Attendo Supabase"; the client secret saved at first was wrong ("invalid_client"),
  so the Owner saved a new one in both on 23 Dec 2026. "Skip nonce checks" and "allow users
  without an email" are off. See Google Cloud below for where that client lives.
- [x] SMTP: custom SMTP on in both since 17 Dec 2026 (the Attendo Gmail, port 465; production
  sends up to 100 emails an hour). Gmail refused the password saved then (it wasn't an App
  password), so no email went out until the Owner saved one in both on 23 Dec 2026.
- [x] MFA: TOTP (authenticator app) enabled for enrol and verify; SMS MFA off (paid only).
- [x] JWT signing keys: **current key is ECC (P-256), asymmetric**; the old HS256 shared secret
  is kept as "previous" to verify older tokens. Staging also has a standby key. (Earlier notes
  said legacy; this is already done.)
- [x] API keys: a publishable key and a secret key named "default" exist on prod. Supabase warns
  that legacy API keys retire in early 2027: the app already uses the publishable key; check that
  nothing uses the legacy anon or service_role keys before then.
- [x] Data API enabled in both: 2 of 2 schemas exposed (the defaults), extra search path
  `public, extensions`, max rows 1000, **"Automatically expose new tables" off**. So every new
  table needs explicit `grant` lines in its migration (the existing migrations already do this).
  The Vault integration is installed on prod.
- [x] Database (prod): SSL enforcement **off**; no network restrictions (all IPs allowed);
  connection logging off.
- [x] Migrations: both have the three migrations and the college pack, staging since 18 Dec 2026
  (`db-staging.yml`) and production since release 0.1.0 on 23 Dec 2026.
- [x] Integrations: neither project is connected to a GitHub repository or to Vercel, although
  the Supabase GitHub App is installed on this repository (unused).
- [x] Auth details, both (17 Dec 2026): email OTP and links expire after 3600 seconds (8-digit
  codes); refresh-token rotation on (10-second reuse interval); access tokens last 3600 seconds;
  minimum password length 6 (the app's own rules are stricter); CAPTCHA off (the app runs
  Turnstile itself). Since 23 Dec 2026 "Secure password change" is on and the limits per IP
  address are higher ([06](06-supabase.md) has the numbers), which finishes Stage 1 TG7's settings.
- [x] Email templates, both (23 Dec 2026): "Confirm sign up" and "Reset password" hold the files
  of `supabase/templates/` with the subjects in `supabase/config.jsonc`. The rest are Supabase's
  defaults, for emails the app doesn't send.
- [ ] Not opened: Vault, `pg_cron`, `pg_net`, storage buckets (believed none); hosted Postgres
  version.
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
- [x] Inbound filters: browser-extension errors, health checks, legacy browsers, web crawlers,
  hydration errors and ChunkLoadErrors are filtered; localhost events are **not** filtered.
- [x] Spike protection: on for `attendo-web`, with no notification action.

## Google Cloud and Gmail

- [x] The first Google account signed in to the Owner's Chrome (a personal account, not the main
  email; names in the private pack) has a Cloud project "Attendo" (`attendo-65239`, Firebase
  linked, made 12 Nov 2026 for the earlier Android app), publishing status "In production",
  External, 0 of 100 user cap. Its OAuth clients: two Android clients and one auto-created Web
  client. No client named "Attendo Supabase" was found under this account.
- [x] The Google client that Supabase uses is **not** in that project. It is the Web client
  "Attendo Supabase" (made 25 Nov 2026) in a second Cloud project, also named "Attendo"
  (`attendo-515800`), owned by the Attendo Gmail account (the second Google account signed in to
  the Owner's Chrome). Its redirect URIs are the two Supabase callbacks
  (`https://<project ref>.supabase.co/auth/v1/callback` for prod and staging); its only JavaScript
  origin is `http://localhost:3000`. Two client secrets, both enabled: the one Supabase uses in
  both projects since 23 Dec 2026, and the old one, to disable once sign-in works with the new.
- [x] That project's Google sign-in screen is **"In production"** since 23 Dec 2026, right after
  release 0.1.0: External, open to every Google account. Its Branding page has the app name, the
  Attendo Gmail, production's home, privacy and terms addresses, and three authorized domains (the
  two Supabase projects' and production's). It has no logo and asks only for the email address and
  profile, so Google needs no verification. Google does say "Your branding needs to be verified
  before it can be shown to users": until then its screen reads "to continue to
  `<project ref>.supabase.co`" instead of "Attendo". Verifying needs proof of owning every
  authorized domain, and Supabase's isn't ours; a Supabase custom domain costs money.
- [x] The Attendo Gmail account's app password for Supabase SMTP: the Owner entered it in both
  projects on 23 Dec 2026 (Supabase, SMTP above).

## Not set up yet

- [ ] UptimeRobot (believed: no account yet).
- [ ] The backup age key pair (believed: not made yet).
