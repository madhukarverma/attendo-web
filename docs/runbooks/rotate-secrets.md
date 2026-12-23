# Runbook: rotate a secret

Spec 20.1 (every variable and where it is set), SEC-S-002, Stage 0 TG18. Values are typed into the
dashboards by the Owner, never pasted into a chat, a file, an issue or a commit (rule 1 in
`CLAUDE.md`). This runbook names the variable and the place; it never holds a value.

## When to rotate

- **Now:** a value was committed, pasted somewhere it shouldn't be, shown in a log or a
  screenshot, or a device that had it was lost; gitleaks or GitHub secret scanning flags it; a
  dashboard shows a sign-in you don't recognise.
- **Soon:** someone who had dashboard access no longer needs it.
- **Yearly** (each January, before Semester II): the database passwords and the access tokens
  (`SUPABASE_DB_URL`, `BACKUPS_DISPATCH_TOKEN`, `SENTRY_AUTH_TOKEN`). The rest only on a leak,
  because rotating them costs students something (see the notes in the table).

## The order, every time

1. Create the new value in the service's dashboard.
2. Set it everywhere the table says (all environments it applies to).
3. Redeploy or re-run what reads it: Vercel › Deployments › the latest production deployment ›
   Redeploy (env changes reach only new deployments); a GitHub workflow › Run workflow.
4. Check it works: `/api/health`, the Keep-alive workflow (Run workflow), a preview on any open pull
   request, a sign-in once sign-in exists.
5. Revoke the old value in the service's dashboard. On a leak, do this as soon as step 2 is done,
   even if it means a few minutes of errors.
6. Note the date and the variable name (never the value) in the offline breach record if it was a leak
   (`data-breach.md`), or in the `incident.md` timeline.

## Where each one lives

Vercel means Vercel › attendo-web › Settings › Environment Variables (Vercel asks for the
authenticator code to reveal or edit). GitHub means `attendo-web` › Settings › Secrets and
variables › Actions, or › Environments (`staging`, `production`) where noted.

| Variable | Create the new one in | Set it in | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Not a secret | Vercel; GitHub variables `SUPABASE_{STAGING,PRODUCTION}_URL` | Changes only if a project is recreated |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (a `sb_publishable_...` key) | Supabase › the project › Settings › API Keys › create a publishable key | Vercel (Production gets attendo-prod's, Preview and Development get attendo-staging's); GitHub variables `SUPABASE_{STAGING,PRODUCTION}_PUBLISHABLE_KEY` | Public by design (RLS applies); rotate only if abused. Delete the old key after the redeploy |
| `SUPABASE_SERVICE_ROLE_KEY` (a `sb_secret_...` key, Stage 1) | Supabase › Settings › API Keys › create a secret key | Vercel Production (attendo-prod's) and Preview (attendo-staging's); staging's also sits in the shell of whoever runs `pnpm seed:test-users` against staging (14.3), for that run only, never in a file. The local stack's key is no secret | Bypasses RLS: on a leak, rotate first, then `data-breach.md`. Delete the old key, which revokes it at once. The legacy `service_role` JWT is a second way in while legacy keys are enabled: disable them (Settings › API Keys › Legacy API keys) once nothing uses them, and if it leaked, disable them at once |
| `SUPABASE_DB_URL` (TG9) | Supabase › the project › Database settings › Reset database password | GitHub › Environments `staging` and `production`; `attendo-backups` secrets `STAGING_SUPABASE_DB_URL` and `PROD_SUPABASE_DB_URL` (Session pooler string) | Resetting the password revokes the old one at once |
| `BACKUPS_DISPATCH_TOKEN` (Stage 1) | GitHub › Settings › Developer settings › Fine-grained tokens: `attendo-backups` only, Actions read and write (`restore.md`, step 5) | GitHub › Environments `production` | Delete the old token in the same page. The CI workflows need no Supabase access token: the CLI reaches each database with `SUPABASE_DB_URL` alone |
| `CRON_SECRET` (Stage 5) | Your computer: `openssl rand -base64 48` (the guard needs at least 32 bytes) | Vercel (all environments); Supabase Vault in each project, for `pg_cron` | Set both places before the next minute tick, or jobs fail closed until they match |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (Stage 5) | Your computer, with the `web-push` version pinned in ADR-0021 (`pnpm --filter @attendo/web exec web-push generate-vapid-keys` once Stage 5 adds it), never an unpinned download | Vercel | Every push subscription breaks: students must turn reminders on again. Only on a leak |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash › the database › reset the credentials | Vercel (all environments) | The old token stops at once; rate limits fail open or closed as the route decides |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare › Turnstile › the widget › Rotate secret key: "Attendo" for Production and Development, "Attendo staging" for Preview (ADR-0033) | Vercel (that widget's environments) | The site key stays the same; only the secret changes. The rate-limit keys are HMACs with it, so every rate-limit window starts afresh. Never Cloudflare's always-pass test secret on a deployed environment: it would make those keys reversible |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry › attendo-web › Settings › Client Keys (DSN) › Generate new key | Vercel (all environments) | Public by design; rotate if someone floods it. Disable the old key |
| `SENTRY_AUTH_TOKEN` | Sentry › Settings › Organization Tokens | Vercel and GitHub | Revoke the old token |
| `ICAL_TOKEN_PEPPER` (Stage 3) | Your computer: `openssl rand -base64 48` | Vercel | Every calendar feed link stops working: students copy a new link. Only on a leak |
| `BACKUP_AGE_PUBLIC_KEY` | Your computer: `age-keygen -o attendo-backup.key` (`restore.md`) | `attendo-backups` variable | Not secret; rotate when the private key is lost or exposed. Keep the old private key until its backups expire (30 days), then destroy it |
| `GOOGLE_OAUTH_CLIENT_ID/SECRET` (Stage 1) | Google Cloud › APIs and Services › Credentials › the client › Add secret | Supabase › Authentication › Sign In / Providers › Google, in each project | Disable the old secret once sign-in works |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (Stage 1) | The Attendo Gmail account › Security › App passwords: create one, then remove the old | Supabase › Authentication › SMTP Settings, in each project; Vercel (`nodemailer`) | Only `SMTP_PASS` is secret |
| `OWNER_ALERT_EMAIL`, `NEXT_PUBLIC_SITE_URL` | Not secrets | Vercel | Change when the address or domain changes |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Vercel › Settings › Deployment Protection › Protection Bypass for Automation › regenerate | GitHub secret | Used only by the preview check (`preview.yml`) |

## Two-factor sign-in and recovery codes

Every dashboard above has two-factor sign-in with an authenticator app (`ACCOUNTS_SETUP.md`
section 11). Their recovery codes are the keys to the keys:

- Keep them offline: on paper, or on the USB drive with the backup key. Never in cloud storage,
  email, a note app that syncs, or a chat.
- After you use a recovery code, generate a fresh set in that dashboard and replace the old copy.
- If the phone with the authenticator is lost: sign in to each dashboard with a recovery code,
  remove the lost device, enrol the new phone, generate new codes. GitHub first, because it can
  change the code itself.
- If an account shows a sign-in you don't recognise: change its password, sign out all sessions,
  regenerate recovery codes, then rotate every secret that dashboard can show.
