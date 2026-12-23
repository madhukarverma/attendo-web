# 9. Environment variables inventory

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). **Names and locations only. No value of
any secret, key, token or password belongs in this file, in git, or in a chat message** (rule 1,
spec 20.1). The Owner enters every value in the service's own dashboard.

Sources of truth: `apps/web/.env.example` (every app name, empty), `apps/web/src/lib/env-schema.ts`
(which are required), `docs/ACCOUNTS_SETUP.md` ("Where each secret goes") and the workflows.

Legend: **set** = in place today (14 Dec 2026). **needed** = required, but missing. **later (Sn)** =
not read yet; set it in Stage n, when the code first reads it. **placeholder** = CI or tests use a
made-up value. **-** = not used there.

## The app (Next.js)

| Name | Service | Local `.env.local` | Vercel Preview | Vercel Production | GitHub Actions | Supabase |
|---|---|---|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | app | optional | optional | optional (falls back to `VERCEL_PROJECT_PRODUCTION_URL`) | - | - |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase | required (local stack or staging) | set (`attendo-staging`) | set (`attendo-prod`) | placeholder (`ci.yml` web job) | - |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase | required | set (staging publishable key) | set (prod publishable key) | placeholder | - |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | - | later (S5) | later (S5) | - | - |
| `CRON_SECRET` | app, internal jobs | optional (routes fail closed) | later (S5) | later (S5) | placeholder (Playwright's test-only secret) | Vault, later (S5) |
| `UPSTASH_REDIS_REST_URL` | Upstash | required | set | set | placeholder | - |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash | required | set | set | placeholder | - |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare | required (Cloudflare's test key works) | set (branch `main`: the staging widget's, ADR-0033) | set | Cloudflare's test key | - |
| `TURNSTILE_SECRET_KEY` | Cloudflare | required (Cloudflare's test secret works) | set (the staging widget's; never Cloudflare's test secret, which would unkey the rate-limit hashes) | set | placeholder | - |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry | leave empty | set | set | - | - |
| `SENTRY_AUTH_TOKEN` | Sentry | - | later | later | later | - |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Web Push | - | later (S5) | later (S5) | - | - |
| `VAPID_PRIVATE_KEY` | Web Push | - | later (S5) | later (S5) | - | - |
| `VAPID_SUBJECT` | Web Push (a `mailto:` address) | - | later (S5) | later (S5) | - | - |
| `ICAL_TOKEN_PEPPER` | app, calendar feed | - | later (S3) | later (S3) | - | - |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Gmail | - | later | later | - | Auth SMTP settings, needed before real sign-ups |
| `OWNER_ALERT_EMAIL` | app, free-tier alerts | - | later | later | - | - |
| `ATTENDO_E2E` | tests only | Playwright sets `on` | never | never | Playwright sets `on` | - |

## Set by Vercel itself

`VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_PROJECT_PRODUCTION_URL`, `NEXT_PUBLIC_VERCEL_ENV`,
`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`: automatic on Preview and Production while "Automatically
expose System Environment Variables" is on. Unset locally (the code falls back).

## GitHub only

| Name | Kind | Where | State |
|---|---|---|---|
| `VERCEL_AUTOMATION_BYPASS_SECRET` | secret | repository | set |
| `SUPABASE_STAGING_URL`, `SUPABASE_STAGING_PUBLISHABLE_KEY` | variable | repository | set |
| `SUPABASE_PRODUCTION_URL`, `SUPABASE_PRODUCTION_PUBLISHABLE_KEY` | variable | repository | set |
| `SUPABASE_DB_URL` | secret | environment `staging` | set 17 Dec; password refused, reset pending (blocks staging migrations) |
| `SUPABASE_DB_URL` | secret | environment `production` | set 17 Dec (Release workflow) |
| `BACKUPS_DISPATCH_TOKEN` | secret | environment `production` | later: before the first release with users (`docs/runbooks/restore.md`, step 5) |
| `BACKUP_AGE_PUBLIC_KEY` | variable (not secret) | private `attendo-backups` repository | later |
| `PROD_SUPABASE_DB_URL`, `STAGING_SUPABASE_DB_URL` | secret (session pooler addresses) | private `attendo-backups` repository | later |
| `APP_URL` | plain value in `keep-alive.yml` | workflow file | set (production address) |

## Supabase dashboard only

| Name | Where | State |
|---|---|---|
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | Authentication, Google provider, both projects | provider is on in both (14 Dec check), same client "Attendo Supabase" in the Attendo Gmail account's Cloud project; its secret is saved in both (replaced 23 Dec 2026) |
| SMTP values (above) | Authentication, SMTP settings, both projects | set in both: `smtp.gmail.com`, port 465, the Attendo Gmail, its App password (23 Dec 2026) |
| `CRON_SECRET` | Vault, for `pg_cron` | later (S5) |
| Database password | the Owner's password manager | set at project creation |

## Local tooling (no secrets)

`PLAYWRIGHT_CHROMIUM_EXECUTABLE` (use an installed Chromium where Playwright can't download one),
`PLAYWRIGHT_BROWSERS_PATH` (on the Owner's Windows PC, a folder on `D:`), `CHROME_PATH` (Lighthouse
in a cloud container: the pre-installed Chromium), `LHCI_BASE_URL` (set by `preview.yml`).

## Rules

- Read variables only through `serverEnv` and `publicEnv` (`apps/web/src/lib/env.ts`,
  `public-env.ts`), never `process.env` elsewhere in the app.
- When code first reads a variable, make it required in `env-schema.ts` and set it in Vercel for
  every environment before the merge, or the build fails.
- `NEXT_PUBLIC_*` values reach the browser; `scripts/check-public-env-leak.mjs` fails CI if a
  server-only value shows up in the client bundle.
- To give a value to Claude, don't. Tell the Owner the variable's name and where it goes; they
  enter it.
