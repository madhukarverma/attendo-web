# Status

The handoff note between sessions. Read it at the start of every session and update it at the
end of every task group: tick the box, then rewrite "Next action" and "Open issues". Never put
secret values here.

Last updated: 11 Dec 2026

## Stages

| Stage | Name | State |
|---|---|---|
| 0 | Foundations | In progress: plan approved 27 Nov 2026 |
| 1 | Identity, onboarding, college pack, public landing | Not started |
| 2 | Attendance core | Not started |
| 3 | Timetable and calendar | Not started |
| 4 | Class groups, roles, moderation | Not started |
| 5 | Notifications | Not started |
| 6 | Tasks, focus, syllabus | Not started |
| 7 | Statistics, grades, insights, reports | Not started |
| 8 | Friends, data rights, feedback | Not started |
| 9 | Full console, personalisation | Not started |
| 10 | Hardening and launch | Not started |

## Stage 0 task groups

The plan is in [stage-00-plan.md](stage-00-plan.md). There's one PR per task group.

- [x] TG1 `docs/stage0-plan`: save the plan and status
- [x] TG2 `chore/stage0-monorepo`: monorepo, toolchain, first CI
- [x] TG3 `chore/stage0-claude-hooks`: hooks, permissions, quiet output, map check
- [x] TG4 `chore/stage0-claude-agents`: rules, reviewer, skills
- [x] TG5 `docs/stage0-adrs`: ADRs 0001 to 0023
- [x] TG6 `feat/stage0-core`: Clock and IDs
- [x] TG7 `feat/stage0-ui-tokens`: tokens and contrast
- [x] TG8 `feat/stage0-ui-motion`: motion registry and Storybook
- [x] TG9 `feat/stage0-db`: Supabase base schema
- [x] TG10 `feat/stage0-web-skeleton`: Next.js app and placeholder routes
- [x] TG11 `feat/stage0-web-security`: env validation, headers, proxy
- [x] TG12 `feat/stage0-web-routes`: health, internal guards, logger, errors
- [x] TG13 `ci/stage0-gates`: remaining required gates
- [x] TG14 `feat/stage0-services`: Vercel, Sentry, preview checks (the run on a real preview
  and the build-log review wait on the Owner's Vercel steps; TG19 records them)
- [x] TG15 `ci/stage0-nightly`: nightly runs, Dependabot, final protection (the protection itself
  is an Owner step: the cloud session can't call that API)
- [ ] TG16 `ops/stage0-backup`: keep-alive, backup, restore drill
- [ ] TG17 `docs/stage0-docs`: CLAUDE.md, README, CONTRIBUTING, architecture, traceability
- [ ] TG18 `docs/stage0-security`: threat model v1 and runbooks
- [ ] TG19 `docs/stage0-close`: evidence, LSP, UAT

## Next action

Start TG16 (keep-alive, backup, restore drill). One thread builds TG16 to TG19 in order, one PR
each, and merges each once CI is green. Since TG13 the required checks are `ci`, `security`, `db`,
`web (build and smoke)` and `pr (title, IDs, changeset)`. Since TG15 `nightly.yml` runs the full
Playwright set on four browsers, Lighthouse and the audits at 02:00 IST. After TG15 merges,
dispatch it on `main` and add the run to TG15's evidence (the exit gate "all CI checks green on
an empty app") in TG16's PR. Locally: the app with `pnpm dev`
(http://localhost:3000), Storybook with `pnpm storybook` (http://localhost:6006), the database
with `pnpm exec supabase start` (see supabase/CLAUDE.md). Vercel deploys `main` to
attendo-web-lovat.vercel.app from the root `vercel.json`.

## Owner steps coming up

- Now (TG3 interim, approved 10 Dec 2026; TG15 makes it final with the same rule): turn on branch
  protection for `main`. The cloud session can't call that GitHub API. In GitHub, Settings > Branches > Add classic branch protection rule,
  pattern `main`: require a pull request before merging (0 approvals), require status checks to
  pass with `ci`, `security`, `db`, `web (build and smoke)` and `pr (title, IDs, changeset)`
  (TG13 added the last two), require linear history, and do not allow bypassing. Or run this one
  line in a terminal signed in with `gh`:
  `gh api -X PUT repos/madhukarverma/attendo-web/branches/main/protection -F "required_status_checks[strict]=false" -f "required_status_checks[contexts][]=ci" -f "required_status_checks[contexts][]=security" -f "required_status_checks[contexts][]=db" -f "required_status_checks[contexts][]=web (build and smoke)" -f "required_status_checks[contexts][]=pr (title, IDs, changeset)" -F enforce_admins=true -F "required_pull_request_reviews[required_approving_review_count]=0" -F restrictions=null -F required_linear_history=true -F allow_force_pushes=false -F allow_deletions=false`
- TG15: in GitHub, Settings › Advanced Security (or Code security): turn on Dependabot alerts
  and Dependabot security updates (security updates are off as of 11 Dec 2026). Weekly version
  updates already run from `.github/dependabot.yml`.
- TG9: put `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_URL` in the GitHub `staging` environment, then
  run `supabase login` and `supabase link` once in your own terminal.
- TG14: the Vercel import, the Turnstile widget and every Vercel environment variable are done
  (11 Dec 2026: Supabase `attendo-prod` for Production, `attendo-staging` for Preview and
  Development, Turnstile, Upstash, `NEXT_PUBLIC_SENTRY_DSN`), and so are the Supabase Auth URLs in
  both projects. Still to do:
  - In Vercel, Settings › Deployment Protection: turn on "Protection Bypass for Automation", and
    put its value in the GitHub secret `VERCEL_AUTOMATION_BYPASS_SECRET` (Settings › Secrets and
    variables › Actions). The `preview` workflow fails until then. Once it passes on a preview,
    add `preview (headers and Lighthouse)` to the required checks (spec 15.5 item 7); it stays
    optional until previews build and the secret is set.
  - The Google OAuth origin, the UptimeRobot sign-up.
  - Together, on the first preview that builds: read its build log for leaked values (SEC-S-027).
  - Never authorise a preview for a fork's pull request in Vercel: the `preview` workflow sends
    the bypass secret to the preview, and a fork's code could read it from the request.
  - When you're back: ADR-0027 (Sentry in the browser loads lazily, without browser traces) was
    accepted under your "decide without me" instruction; say if you want browser traces back.
- Before Stage 1 goes live: set Vercel's Production Branch to `production` (spec 15.4,
  ADR-0025). Until then `main` deploys placeholder pages to attendo-web-lovat.vercel.app.
- TG16: the age key pair, the private `attendo-backups` repo and its secrets, the restore drill.
- TG19: install the TypeScript language server, then run the UAT.

## Open issues

- Quiet output: every `vitest.config` imports `vitestReporters` and every `playwright.config`
  `playwrightReporter` from `@attendo/config/reporters` (apps/web does since TG10).
- Since TG11 the proxy sends signed-out visitors from `/app`, `/console`, `/welcome` and
  `/onboarding` to sign in, so axe checks only the open pages; the signed-in placeholders come back
  under axe once Stage 1 signs a test user in (`apps/web/e2e/routes.ts`, `signedInPages`).
- The console needs a platform role and an `aal2` session (SEC-S-005), so no one can open it
  until MFA enrolment exists (Stage 4). knip treats `src/lib/supabase/{server,browser}.ts` as
  entries until Stage 1 imports them.
- Stage 1 (AUTH-F-005): the proxy already writes Supabase auth cookies with the @supabase/ssr
  0.12.7 defaults (not `HttpOnly`, no `Secure`). Set `cookieOptions` when sign-in arrives, and
  weigh `HttpOnly` against the browser client reading the session. Also turn on asymmetric JWT
  keys so `getClaims` verifies locally instead of calling Supabase on every private page.
- Since TG13 the `security` job runs OSV-Scanner online in CI. The cloud sessions can't reach
  api.osv.dev; there, `osv-scanner scan source -L pnpm-lock.yaml --offline-vulnerabilities
  --download-offline-databases` works (the database comes from storage.googleapis.com). On 11 Dec
  2026 it found 7 medium advisories (css-what, glob, minimatch: dev tools only), none blocking.
- PERF-N-003: public pages are at 137.3 KB of their 150 KB budget (ADR-0026) before any Attendo
  code. Stage 1's landing page has about 12 KB to spend; split anything bigger.
- Turbo `--affected` and cached results apply only to pull requests; `main` runs every task with
  `--force`, so an input Turbo doesn't hash (the Node 26 patch release CI picks, the runner image)
  shows up on `main` at the latest. `turbo.json` hashes `.nvmrc`, `.npmrc` and
  `pnpm-workspace.yaml` for every task.
- Stage 1: `apps/web` runs only `src/**/*.test.ts` under Node. The first component or hook tests
  need `*.test.tsx`, jsdom and Testing Library in `vitest.config.ts`, or `src/features/**` misses
  its 70% gate.
- Semgrep (CI) is pinned, its PyPI dependencies are not. Pin them with a hashed requirements file
  if a Semgrep run ever changes without a version bump.
- Since TG12 the internal job routes are guarded placeholders. Each job's stage adds its work, the
  service-role client (`SUPABASE_SERVICE_ROLE_KEY`, then required) and the `job_runs` row of
  OPS-N-004: tick in Stage 5, daily with the purges and archiving (Stages 4 and 8), weekly with
  the console's System page (Stage 9). TG16's keep-alive calls `/api/health`.
- SEC-S-010: no user-facing route handler changes state yet. The first one (Stage 1) adds the
  shared check: `POST` with JSON only and `Origin` equal to `SITE_URL`.
- Since TG14 the `preview` workflow sends the bypass secret as a header on every request the page
  makes, to any host (Chrome's extra headers can't be limited to one). The public pages request
  only their own origin today, and `lighthouserc.cjs` blocks Sentry's hosts, which only get
  traffic on an error. When `/sign-in` loads Turnstile (Stage 1), the header would reach
  Cloudflare too: switch to Vercel's bypass cookie or block that host then.
- Lighthouse covers `/` and `/sign-in`; `/app` (90 or more, PERF-N-002) joins when Stage 1 can
  sign a seeded test user in.
- Browser Sentry has no performance traces and misses errors from before it loads (ADR-0027).
- The guard hook is a guardrail, not a security boundary: it allows anything it can't parse, such
  as a file read inside `$(...)` in double quotes or a script run with `node -e`.
- Since 11 Dec 2026 production's `/api/health` answers `db: "down"`: `attendo-prod` has no
  migrations yet, so the `public.health` RPC is missing. Expected until the first release applies
  the migrations to production (spec 15.4); staging gets them from `db-staging.yml` on merge once
  its secrets are in the `staging` environment (TG9 Owner step).
- Dependabot (TG15) should take its Node version from `.nvmrc` (read in dependabot-core's
  `node_version_manager.rb`, not yet seen in a run). Check the first Monday run under Insights ›
  Dependency graph › Dependabot; if it reports an engine error, record a fix here.
