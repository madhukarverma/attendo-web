# 2. Architecture: how the six services fit together

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). The full picture as built is in
`docs/architecture.md`; this page is the short version, plus the links between services that are
easy to break. Each service has its own page: [GitHub](03-github.md), [Vercel](04-vercel.md),
[Cloudflare](05-cloudflare.md), [Supabase](06-supabase.md), [Upstash](07-upstash.md),
[Sentry](08-sentry.md).

Every service is on a free tier (ADR-0002). There is no custom domain yet: the app lives at
`https://attendo-web-lovat.vercel.app`.

## Request flow

```text
Student's browser (PWA; personal data in an IndexedDB database via Dexie, synced by packages/sync)
  |
  |  HTTPS
  v
Vercel, region bom1 (Mumbai): Next.js 16 from apps/web, Node.js runtime throughout
  |- src/proxy.ts: refreshes the Supabase session, sets the CSP nonce, redirects to
  |  sign-in, /welcome or /onboarding, hides /console
  |- server actions (auth, onboarding, settings)
  |    |- Upstash Redis: sliding-window rate limits (fail open after 1 s)
  |    |- Cloudflare Turnstile siteverify: bot check on sign-up and reset (fail closed after 5 s)
  |    |- Pwned Passwords range API: leaked-password check (D1)
  |    '- Supabase Auth and RPCs, as the signed-in student (RLS applies)
  |- route handlers: /auth/callback, /api/health, /api/internal/{tick,daily,weekly}
  |  (guarded placeholders), /api/ical/[file] (404 until Stage 3)
  '- instrumentation.ts: checks the environment at start-up, then starts server Sentry
  v
Supabase, region ap-south-1 (Mumbai): Postgres (17 in the local config) with RLS on every table, SECURITY DEFINER RPCs
(sync_push, sync_pull, set_academic_context, record_consent, complete_onboarding, health), Auth

Sentry: errors from the server (instrumentation.ts) and from a lazy bare browser client.
GitHub: source, CI gates, staging migrations, keep-alive, nightly runs, and the preview check
that Vercel starts through a repository_dispatch event.
```

The browser talks to Supabase directly too: the sync engine pushes and pulls through the
browser Supabase client (`createRpcTransport`), which is why the session cookies are readable by
the browser (ADR-0029).

## Links between services that are easy to break

1. **Vercel environment picks the database.** Production uses Supabase `attendo-prod`; Preview and
   Development use `attendo-staging`. A PR preview therefore needs staging's migrations, which
   come only from `db-staging.yml` when its pull request merges: a preview of a pull request that
   adds a table runs without it.
2. **Auth redirects.** Supabase Auth sends email links and OAuth back to `/auth/callback`: an email's
   link always to the project's Site URL (`supabase/templates/`), OAuth to a host on its redirect
   allow-list. Staging's list has localhost, its own address and every preview (ADR-0033);
   production's has only its own address.
3. **Turnstile hostnames.** A widget only renders on the hostnames listed on it: "Attendo" has
   production and `localhost`, "Attendo staging" has `attendo-staging.vercel.app` (ADR-0033). So
   a pull request's own preview can't pass the check, and sign-up is tried on staging.
4. **Rate-limit keys use the Turnstile secret.** Upstash keys are an HMAC of the IP or email keyed
   with `TURNSTILE_SECRET_KEY`. Rotating that secret silently restarts every rate-limit window
   (harmless, but surprising). Keys are prefixed `attendo:<VERCEL_ENV>:<limit name>`, because
   staging and production share one Redis database.
5. **The required preview check depends on Vercel.** Vercel's GitHub integration sends a
   `repository_dispatch` (`vercel.deployment.success`) when a preview is ready. `preview.yml` then
   runs from `main`, opens the protected preview with the GitHub secret
   `VERCEL_AUTOMATION_BYPASS_SECRET` (Vercel's "Protection Bypass for Automation") and posts the
   commit status `preview (headers and Lighthouse)`, one of `main`'s six required checks. If
   Vercel's repository_dispatch toggle goes off, the bypass secret is rotated in Vercel only, or the
   Vercel GitHub app loses access, every PR stays blocked. Manual fallback: run the Preview
   workflow by hand on `main` with the branch's preview address and the PR's head commit.
6. **A required variable missing in Vercel fails the build.** `next.config.ts` parses the
   environment at build time (SEC-S-002). Making a variable required means setting it in Vercel,
   for every environment that builds, before the merge.
7. **Keep-alive has its own copy of the Supabase keys.** `keep-alive.yml` reads the GitHub Actions
   variables `SUPABASE_{STAGING,PRODUCTION}_{URL,PUBLISHABLE_KEY}`. If a Supabase key rotates,
   update both Vercel and these variables. Free projects pause after 7 days idle; both were found
   paused once (12 Dec) and resumed by hand.
8. **Sentry names releases from Vercel.** The release is `VERCEL_GIT_COMMIT_SHA` and the
   environment is `VERCEL_ENV`, which need Vercel's "Automatically expose System Environment
   Variables" on.
9. **Production follows the `production` branch** (spec 15.4, ADR-0025), since 17 Dec 2026. A
   merge to `main` builds a preview, the staging site; only the Release workflow (TG15) moves
   `production`, and Vercel deploys it.
10. **Scheduled jobs come from the database, not Vercel.** The plan (ADR-0010, spec 8.7) is
    Supabase `pg_cron` plus `pg_net` calling `POST /api/internal/tick` every minute with an
    `x-cron-secret` header; `CRON_SECRET` lives in Vercel and in Supabase Vault. Not wired yet: the
    routes are guarded placeholders until Stage 5. There are no Vercel cron jobs.
11. **Email.** Supabase Auth sends the confirmation and reset mails, through the Attendo Gmail as
    custom SMTP in both projects. When Gmail refuses a mail, Supabase keeps no account for that
    sign-up, `/sign-up` says that it failed (SYS-500; it kept quiet until 26 Dec 2026, ADR-0037),
    and Sentry gets the error.
12. **Google sign-in.** A Google Cloud OAuth client feeds Supabase's Google provider in each
    project, with each project's `https://<ref>.supabase.co/auth/v1/callback` as a redirect URI.
    The provider is on in both projects (14 Dec check), using the "Attendo Supabase" client in
    the Attendo Gmail account's Cloud project. That client's sign-in screen is open to every
    Google account since release 0.1.0 (23 Dec 2026).
13. **The canonical URL.** `SITE_URL` (`apps/web/src/lib/site-url.ts`) is `NEXT_PUBLIC_SITE_URL`, else
    Vercel's `VERCEL_PROJECT_PRODUCTION_URL`, else localhost. It feeds canonical links, the
    sitemap, robots and the Origin check planned for route handlers (SEC-S-010).
