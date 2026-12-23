# 4. Vercel: hosting

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). Why it is set up this way: ADR-0004,
ADR-0022, ADR-0025.

## Project

- Hobby (free) plan, project `attendo-web`, imported 11 Dec 2026 with Root Directory `./`.
- Production address: `https://attendo-web-lovat.vercel.app`. No custom domain (a free one from
  the GitHub Student Pack is an option for Stage 10).
- Staging address: `https://attendo-staging.vercel.app` since 23 Dec 2026, a Vercel domain bound
  to `main`'s previews (ADR-0033), because the generated `-git-main-` alias answers 404. It has a
  Turnstile widget of its own: Preview's `TURNSTILE_SECRET_KEY` is that widget's secret, and
  `main`'s builds get its sitekey from a `NEXT_PUBLIC_TURNSTILE_SITE_KEY` row for branch `main`.
- Production Branch is `production` (spec 15.4) since 17 Dec 2026, when it was made at the commit
  production ran (4c1228c). A merge to `main` builds a preview; the Release workflow moves
  `production`.
- Preview deployments are protected (Vercel Authentication). CI opens them with "Protection Bypass
  for Automation"; its secret is the GitHub secret `VERCEL_AUTOMATION_BYPASS_SECRET`.
- The Vercel GitHub app's `repository_dispatch` toggle is on; it starts `preview.yml`. Vercel sends
  no `deployment_status` events for this project, so do not build on those.
- Never authorise a preview for a fork's PR: `preview.yml` sends the bypass secret to the preview.

## Build overrides (root `vercel.json`)

```json
{
  "framework": "nextjs",
  "installCommand": "npm install --global pnpm@10.34.9 && pnpm install --frozen-lockfile",
  "buildCommand": "pnpm --filter @attendo/web build",
  "outputDirectory": "apps/web/.next",
  "regions": ["bom1"]
}
```

Vercel's Next.js builder looks for `next` from the repository root, so the root `package.json`
also lists `next` at the same pinned version (knip ignores it). No Vercel CLI is used; settings
are changed in the dashboard. Node 26.x is the project's Node version.

## Runtimes

- Everything runs on the Node.js runtime. No route uses the Edge runtime.
- `src/proxy.ts` is Next.js 16's proxy (the old "middleware"). It runs on every path except
  static files and `_next` (its `matcher`): session refresh, the CSP nonce, redirects, the console
  block.
- `/api/internal/{tick,daily,weekly}` declare `runtime = 'nodejs'`; `tick` has `maxDuration = 60`.
  They are POST-only, guarded by the `x-cron-secret` header, and are placeholders until Stage 5.
- Public pages are static (prerendered); private pages call `connection()` so the nonce applies.
- No Vercel cron jobs: scheduled work comes from Supabase `pg_cron` (ADR-0010) once Stage 5
  wires it.

## Environment variables in Vercel

Set on 11 and 12 Dec 2026 (names only; values are in the dashboard):

| Name | Production | Preview | Development |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `attendo-prod` | `attendo-staging` | `attendo-staging` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | yes | yes | yes |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | yes | yes | yes |
| `NEXT_PUBLIC_SENTRY_DSN` | yes | yes | yes |

`NEXT_PUBLIC_SUPABASE_ANON_KEY` holds the project's new-style publishable key (`sb_publishable_...`)
under the old name. Everything else in `.env.example` is not set yet and is optional until its
stage. Vercel's system variables (`VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`,
`VERCEL_PROJECT_PRODUCTION_URL` and the `NEXT_PUBLIC_` copies) come from "Automatically expose
System Environment Variables", which must stay on. Vercel asks for the Owner's authenticator code to
reveal or edit variables and to redeploy.

## Checking a deploy from a Claude cloud session

The cloud proxy blocks `*.vercel.app`, so Claude can't open the live site from there. Read the
Vercel commit status on the commit instead (`gh api repos/<repo>/commits/<sha>/statuses`), or
use the Owner's browser through Claude in Chrome.
