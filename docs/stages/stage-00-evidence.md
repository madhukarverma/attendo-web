# Stage 0 evidence

Proof for each task group and exit gate (spec 0.2 step 6). TG19 completes this file.

## TG2: monorepo, toolchain, first CI

Run locally on 27 Nov 2026 (Windows 11, Node 26.13.1, pnpm 10.34.9, gitleaks 8.30.1).

- A bad commit message is rejected by the `commit-msg` hook:
  `git commit -m "Added the monorepo stuff"` failed with commitlint `type-empty` and
  `subject-empty` ("found 2 problems"), and no commit was made.
- A staged fake key is blocked by the `pre-commit` hook: a file holding a made-up GitHub token
  (`ghp_` plus 36 random characters) was staged and `git commit -m "chore(config): fake key test"`
  failed with gitleaks reporting "leaks found: 1". The file was then unstaged and
  deleted.
- Gates: `pnpm format:check`, `pnpm lint` (zero warnings), `pnpm typecheck` (no TypeScript
  packages yet), `pnpm test` (11 preset tests pass: 4.5 boundaries, SEC-S-009, jsx-a11y on
  ESLint 10, rule 0.4.11), `pnpm knip`, `gitleaks git` over the full history (no leaks) and
  `pnpm audit --audit-level=high` (no known vulnerabilities) all pass.
- CI: the first green `ci` run is linked from the TG2 pull request.

## TG3: hooks, permissions, quiet output, map check

Run on 10 Dec 2026 (Linux cloud session, Node 26.15.0, pnpm 10.34.9, gitleaks 8.30.1).

- Live demo: the PreToolUse guard, fed the payload Claude Code sends for a Read of
  `docs/ATTENDO_WEB_SPEC.md` with no offset and limit, exits 2 and prints "Blocked:
  docs/ATTENDO_WEB_SPEC.md (about 41k tokens) is never read whole (CLAUDE.md "Finding things").
  List its headings with `grep -n '^#' docs/ATTENDO_WEB_SPEC.md`, then read only the section you
  need". The same Read with `offset: 76, limit: 22` exits 0.
- `pnpm test:tooling` (56 `node --test` cases, part of `pnpm test` in CI) covers every block and
  allow case: whole reads of the spec and curriculum, shell commands that print either file whole
  (Bash and PowerShell forms), `.env` writes by tool and by shell redirect, edits to a migration on
  `origin/main` (against a throwaway git repository), the format hook (format, fix, report what
  remains, ignore, skip) and the map check. `packages/config/test/reporters.test.js` proves the
  quiet reporters locally and the GitHub reporters in CI.
- The map check caught a real slip while this PR was written: the new hooks row named `.env` in
  backticks, and `pnpm check:map` failed with "CLAUDE.md:17: `.env` does not exist".
- Gates: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:map` and
  `pnpm knip` pass.
- Branch protection: GitHub refused the protection API call from the cloud session ("Write access
  to this GitHub API path is not permitted through this proxy"), so it is an Owner step in
  STATUS.md.

## TG8: motion registry and Storybook

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, pnpm 10.34.9).

- The registry is at `packages/ui/src/motion/modes.ts`, not spec 9.8's
  `packages/ui/motion/modes.ts`, next to TG7's `src/color/` and `src/shape/`, so the package's
  tsconfig, Vitest and coverage globs cover it.
- `packages/ui/src/motion/modes.test.ts`: Apple uses the 9.8 table values and its tokens settle
  within 300 ms (MOT-U-001 itself is proven with the first animated components); None disables
  everything (instant springs and timings, no idle loops); with no choice, reduced motion
  selects None and otherwise Apple; an explicit choice always wins (SET-F-030).
- Reviewer pass (fresh context): one Blocking finding, fixed: ADR-0021 had changed the planned
  `motion` major; it stays 14.x.
- `pnpm --filter @attendo/ui build-storybook` builds Storybook 11.0.4 in about 7 seconds. The
  Colours (tokens, subjects, contrast pairs), Type, Space, radius and depth, and Motion stories
  render with no page errors in Chromium, each colour and depth story in Light and Dark panels.
- Storybook 10.6.10 (the plan's major) failed `pnpm audit --audit-level=high` through
  `@storybook/builder-webpack5 > webpack-dev-middleware` ^6 (GHSA-g84c-rxfj-3j2c), so 11.0.4 is
  pinned instead (ADR-0021).
- Gates: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm knip`,
  `pnpm check:map` and `pnpm audit --audit-level=high` pass.

## TG9: Supabase base schema

Run on 11 Dec 2026 (Linux cloud session, Docker 29, Supabase CLI 3.6.0, Postgres 17).

- `supabase db reset` applies `20261211000000_base.sql` from scratch with no errors.
- `supabase test db`: 6 files, 133 pgTAP tests, all pass. They cover the sign-up trigger (names
  from metadata, Google `full_name`, the email prefix and odd types; a name under 2 characters
  falls through to the next candidate, then to "Student"; the 60-character cut; consent only with
  a boolean `age_confirmed` and a `terms_version`, so a missing `age_confirmed` records neither),
  the display name check (1 or 61 characters and outer spaces refused), friend codes (format,
  uniqueness, 500 draws from `new_friend_code`), the column-level `profiles` grant (the owner's
  edits are stored; `is_teacher_verified`, `friend_code` and `onboarded_at` are refused), the
  insert-only `audit_log` (the service role has no update, delete or truncate grant; for the
  owner the trigger refuses all three), and `health()` for anonymous callers.
  `050_role_matrix.test.sql` runs student, moderator, maintainer, developer, admin and super admin
  against every table and the `audit_log_actions` view: what each reads, which flag writes stick,
  and that none edits another user's profile.
- New objects in `public` get no privileges: a probe function created after the migration has
  execute for its owner only, and a probe table has no grants.
- Seeded violation: with RLS switched off on `job_runs`, `000_rls_coverage.test.sql` fails
  "SEC-S-003 every public table has RLS enabled"; switched back on, it passes.
- `pnpm db:types` generates `packages/db/src/types.gen.ts`; CI regenerates it and fails on drift.
- Staging: `db-staging.yml` skips with a notice until the Owner adds `SUPABASE_ACCESS_TOKEN` and
  `SUPABASE_DB_URL` to the GitHub `staging` environment.

## TG10: Next.js app and placeholder routes

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, Next.js 16.5.1).

- `next build` compiles all 41 routes of spec 4.3 as placeholders (static where they can be,
  dynamic for `[subjectId]`, `[userId]`, `[groupId]`, `/help/errors/[code]` and `/auth/callback`).
- `pnpm test:smoke` on `next start`: 67 Playwright `@smoke` tests pass on Chromium. The home page
  renders with exactly one h1, an unknown path gives the 404 page, no page logs a console error,
  and axe finds no serious or critical issue on any placeholder page in Light or Dark (A11Y-N-001).
- `required-server-files.json` records `relativeAppDir: "apps/web"` under the repo root, which is
  what Vercel's Next.js builder uses to package the app when it builds from the root `vercel.json`.
- Vercel: `main` at 7c870b0 (before this PR) failed to deploy, with no app at the root. The
  preview of this PR at 26357f9 built and is Ready (deployment `8VRBjGEJEvqueLgYAijYPVa7rSdi`,
  Vercel commit status "Deployment has completed"), from the root `vercel.json` (ADR-0025).

## TG11: env validation, headers, proxy

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, Next.js 16.5.1).

- `pnpm test` in `apps/web`: 84 Vitest tests pass. They cover the env schemas (required Supabase
  values, empty means missing, pasted spaces trimmed, http only for localhost, a malformed value
  that no code reads yet dropped with a warning instead of failing the deploy, no value
  ever printed), both content security policies (nonce with `'strict-dynamic'` and no
  `'unsafe-inline'` scripts on dynamic pages; `'self' 'unsafe-inline'` on static pages; the
  Supabase, Sentry, Vercel Analytics and Turnstile allow-list and nothing broader; eval only for
  `next dev`; 200 nonces all different), `safeNextPath` against `//evil`, `/\evil`, absolute,
  `javascript:`, encoded (`/%2F%2Fevil`, `/%5Cevil`), CRLF and malformed values, and the proxy's
  redirect matrix (21 cases, plus the console needing a role and `aal2`), and dot segments
  that normalise into `//evil` (`/.//evil`, `/app/..//evil`, `/%2e//evil`).
- `next build` without `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` stops with
  "Invalid public environment variables: NEXT_PUBLIC_SUPABASE_URL is missing;
  NEXT_PUBLIC_SUPABASE_ANON_KEY is missing". With them, `/app`, `/console` and the auth screens
  build as dynamic, the public pages as static.
- `pnpm test:smoke` on `next start`: 56 Playwright tests pass. New in `security.spec.ts`: the
  static policy and every SEC-S-028 header on `/`; a different nonce on each request to
  `/sign-in`, on every script tag, with no console errors; `/app` answers 307 to
  `/sign-in?next=%2Fapp` and every signed-in page redirects the same way, including private
  paths that end like a file (`/app/classes/photo.png`); the query survives;
  no `Access-Control-Allow-Origin` on pages or a preflight (SEC-S-017); no `sourceMappingURL`
  and no `.map` file (SEC-S-026).
- `next dev`: `/`, `/sign-in` and the `/app` redirect load with no console errors under the dev
  policy.

## TG12: health, internal guards, logger, errors

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, Next.js 16.5.1).

- `pnpm test` in `apps/web`: 110 Vitest tests pass (26 new). They cover the cron guard (missing,
  short, wrong, prefix-only and right secret; fail closed when `CRON_SECRET` is unset or under 32
  bytes; bytes, not characters), the job wrapper (the job runs only with the right secret; a
  missing, wrong or unconfigured secret gets the same 401 with no body and a warning coded
  `unauthorized` or `cron_secret_unset`; a throwing job answers the SYS-900 body with neither the
  thrown message nor a stack, and logs only the code), health (exactly `status`, `version`, `db`,
  `time`; 503 with `db: "down"` when the ping fails or throws; the route itself, with every 20.1
  secret set and a stubbed database, answers 200 from `rpc/health` with none of their values,
  and 503 on an error or a network failure), the logger (time, level, route, code, `duration_ms`,
  a 16-character SHA-256 of the user ID, snake_case counts; the raw user ID, other keys and
  free-text codes never written), and every SYS code's body.
- `pnpm test:smoke` on `next start`: 61 Playwright tests pass. New in `api.spec.ts`:
  `/api/health` answers the four keys with `Cache-Control: no-store`, 503 and `db: "down"` with no
  database; each internal job answers 401 with no body without the secret, 401 to a wrong one,
  200 `{ ok, job, counts }` to the right one and 405 to `GET`; `/api/ical/<file>` is a 404.
- `next build` lists `/api/health`, `/api/ical/[file]` and `/api/internal/{tick,daily,weekly}`
  as dynamic route handlers.


## TG13: remaining required gates

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, Next.js 16.5.1, Semgrep 1.189.0,
OSV-Scanner 2.7.1). Each gate passes on the repository and fails once on a seeded violation; the
seeds were removed afterwards.

| Gate | Passes on the repository | Seeded violation, and the result |
|---|---|---|
| Semgrep (SEC-S-008, SEC-S-011), `tools/semgrep/` | `semgrep --test`: 3 of 3 rule files pass their annotated cases; the scan finds nothing | `apps/web/src/lib/seeded-violation.ts` building `` `select * from x where id = ${id}` `` and reading `SUPABASE_SERVICE_ROLE_KEY`: both flagged, exit 1 |
| OSV-Scanner (SEC-S-029), `scripts/check-osv.mjs` | 1,101 packages in `pnpm-lock.yaml`: 7 medium advisories (css-what, glob, minimatch), none high, exit 0 | A lockfile with `lodash@4.17.15`: 3 findings at CVSS 7.2, 7.4 and 8.1 block, exit 1 |
| Public-env leak (SEC-S-001), `scripts/check-public-env-leak.mjs` | 20 server-only values built in, none in the 65 files the browser can download | `/about` rendering `process.env.TURNSTILE_SECRET_KEY`: found in `about.html`, `about.rsc` and its segment payload, exit 1. The static chunks alone would have missed it, so pre-rendered pages are searched too |
| Bundle budgets (PERF-N-003, ADR-0026), `scripts/check-bundle-budgets.mjs` | Every route at 137.3 KB; app pages add 0 KB beyond the shell | A client component with 60 KB of random data on `/about`: 196.7 KB against 150 KB, exit 1 |
| Coverage (14.1), `apps/web` | 110 tests; no `src/features` files yet, so the 70% gate has nothing to measure | An untested `src/features/seeded/seeded.ts`: 0% lines, branches, functions and statements, exit 1 |
| PR checks (15.5 item 10), `scripts/check-pr-meta.mjs` | This PR's body and files pass | The PR template as it comes (IDs only in a comment) as this branch's body: the missing IDs reported, exit 1. The unit test adds a change under `apps/web/src` and gets the changeset problem too |

- `pnpm test:tooling`: the four new scripts have 26 `node --test` cases with fixtures in
  `scripts/test/fixtures/`. Writing them found a real bug: marker 1 of the leak check was a
  prefix of marker 10, so one leak would have been blamed on two names. Markers now end in `q`.
- `packages/core` (95%) and `packages/ui` (80%) already had their coverage gates; `apps/web` now
  reports coverage and holds `src/features/**` at 70%. `packages/sync` (90%) comes in Stage 1.
- CI: a new `security` job (gitleaks moved there, Semgrep, OSV-Scanner); the `web` job builds
  through the leak check, then checks the budgets, runs the smoke set and keeps Playwright traces
  of failed tests for 7 days; the `ci` job keeps Turbo's cache between runs and runs Turbo tasks
  with `--affected` on pull requests; `pr.yml` checks the PR title, requirement IDs and changeset
  and runs again when the title or body is edited.

## TG14: Sentry, preview checks

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, Next.js 16.5.1, `@sentry/nextjs` 11.26.0,
`@lhci/cli` 0.17.0, Chrome for Testing 158).

- **Bundle cost, measured (ADR-0027).** `Sentry.init` in `instrumentation-client.ts` took every
  page from 137.3 KB to 218.3 KB gzipped first load. Loaded lazily, `Sentry.init` was still a
  114 KB chunk; a bare `BrowserClient` with the error integrations was 53 KB, and 22 KB once the
  public values were read without Zod. Pages now load 137.5 KB (the loader), under 150 KB.
- **Delivery, against a stand-in Sentry on 127.0.0.1** (`NEXT_PUBLIC_SENTRY_DSN` pointing at a
  local HTTP server that logs envelopes):
  - Server: `GET /api/e2e/error?token=abc&email=student@nitt.edu` answered a bare 500. The event
    arrived with `release` set to the commit, `environment: preview`, trace `sample_rate` 0.1,
    `request.url` without its query string, no headers, cookies or user; nothing in the envelope
    contained `nitt.edu` or `token=abc`.
  - Browser: on `/about?ref=student@nitt.edu`, the lazy chunk loaded at idle; an uncaught
    `Error('Browser failure for student@nitt.edu')` arrived as `Browser failure for [email]`, with
    the release and environment, no URL and no user. No console errors, so the CSP allowed the
    DSN's host and nothing else was needed.
- `pnpm test` in `apps/web`: new tests for the scrubber (bodies, cookies, headers, query strings,
  IP and user details dropped; emails redacted in messages, exceptions, breadcrumbs, spans; an
  event never dropped), the Sentry options (10% traces, replay off, release and environment,
  `dataCollection` all off, every hook wired, `SYS-900` tag on uncaught errors), the job wrapper
  (a failing job reports its error with `SYS-900`, a passing or refused one reports nothing), the
  CSP (only the DSN's host, never its key) and the forced-error route (404 unless
  `ATTENDO_E2E=on`).
- `pnpm test:smoke`: 62 Playwright tests pass. New: `/api/e2e/error` answers 500 with no message
  and no stack (SEC-S-025).
- `node scripts/check-headers.mjs http://127.0.0.1:3100` on `next start`: every SEC-S-028 header
  and CSP rule holds on `/` (static policy) and `/sign-in` (nonce policy). 6 `node --test` cases.
- `lhci autorun` on `next start`, mobile, 3 runs each: Performance 0.99 on `/` and 0.98 to 0.99 on
  `/sign-in` (budget 0.95), Accessibility 1.0, total blocking time 100 to 180 ms, with the Sentry
  chunk loaded during the run. Every request went to the app's own origin.
- Semgrep (TG13) flagged a test value written as `` `select for ${email}` `` in `scrub.test.ts`; it's now `lookup for`.
- Reviewer (15.1): one blocking finding, fixed. The Console integration keeps logged arguments in
  `breadcrumb.data.arguments` (Next.js logs request errors with `console.error`), and the
  scrubber only looked at top-level strings. It now drops `arguments`, scrubs nested data at any
  depth, drops `url.query` and `url.fragment`, and redacts URL-encoded addresses (`%40`); tests
  cover each. Also from the review: every `dataCollection` field off, a malformed DSN ignored in
  the browser, the forced-error route a 404 on Vercel even with the flag, the bypass secret given
  only to the steps that send it and only to `attendo-web-*.vercel.app`, Sentry blocked during
  Lighthouse runs.
- Not yet proven: the `preview` workflow on a real Vercel preview. Previews fail to build until
  the Supabase values are in Vercel (TG11 Owner step), and the job needs the bypass secret (TG14
  Owner step).
- Follow-up, 12 Dec 2026: with the Vercel values set, PR #33's preview built, but the `preview`
  workflow never started. The repository has no GitHub Deployments, so this Vercel project sends
  no `deployment_status` events. Vercel's current way is a `repository_dispatch` event,
  `vercel.deployment.success`, whose payload carries the deployment's `url`, `environment` and
  `git.sha` (vercel/repository-dispatch `types.ts`). `preview.yml` now listens for it, keeps only
  `environment: preview`, and also takes a manual run with an address. The host check now requires
  this team's suffix (`-madhukarvermas-projects.vercel.app`), adds `https://` when the payload
  leaves it out, and matches the whole value with Bash's `=~`, so a second line can't reach
  `GITHUB_ENV` (checked locally: a deployment URL and the branch alias pass; another project's
  host, `http://`, a trailing domain and a two-line value are refused). It only fires once the file
  is on `main`.
- Proven, 12 Dec 2026, once the Owner's Vercel values and the bypass secret were in place: a manual
  run against PR #35's branch preview
  ([run 48870602253](https://github.com/madhukarverma/attendo-web/actions/runs/48870602253)).
  `check-headers.mjs`: every SEC-S-028 header and CSP rule holds on `/` and `/sign-in`, so the
  preview grades A (D6). Lighthouse CI: 3 runs on each page through Vercel's protection, every
  assertion passed (PERF-N-002). The bypass secret was generated in Vercel and pasted into GitHub
  through the clipboard; it appears nowhere in the repository.

## TG15: nightly runs, Dependabot, final protection

- `apps/web/playwright.config.ts` has four projects: `chromium` (Desktop Chrome), `webkit`
  (Desktop Safari), `pixel-7` and `iphone-14` (spec 14.1). `test:smoke` now runs
  `--project=chromium --grep @smoke`, so PRs keep the 62-test smoke set on Chromium; `test:e2e`
  runs every test on all four.
- `.github/workflows/nightly.yml`, at 02:00 IST, on manual dispatch, and on PRs that change it, the
  Playwright projects or `lighthouserc.cjs`:
  - `e2e`: production build, `playwright install --with-deps chromium webkit`, `test:e2e` (axe in
    both themes on every open page, on every project), traces kept on failure.
  - `lighthouse`: production build, `lhci autorun` with `next start` started by Lighthouse CI on
    port 3100, the same assertions as the preview check (PERF-N-002).
  - `audit`: `pnpm audit --audit-level=high` and OSV-Scanner through `check-osv.mjs` (SEC-S-029),
    so a new advisory turns the night red with no code change.
- `.github/dependabot.yml`: npm from the root (Dependabot reads `pnpm-workspace.yaml`, so one PR
  covers every workspace package, the root `next` included) and GitHub Actions (SHA pins moved
  with their version comments); weekly on Mondays at 06:00 IST, minor and patch grouped, majors
  alone, a 3-day cooldown. Titles are `chore(deps): ...`, `chore(deps-dev): ...` and
  `ci(deps): ...`: `deps-dev` joined the commitlint scopes, and `commitlint` accepts all three
  shapes (checked locally). `check-pr-meta.mjs` already lets Dependabot's body through. Dependabot
  picks its Node from `.nvmrc` (its `node_version_manager.rb`), so `engine-strict` and Node 26
  don't stop it.
- Local runs (cloud session, 11 Dec 2026):
  - `playwright test --project=chromium --project=pixel-7` on `next start`: 124 tests pass (62 on
    each). The cloud session can't download WebKit, so the `webkit` and `iphone-14` projects are
    proven on GitHub.
  - `lhci autorun --collect.startServerCommand=...`: Lighthouse CI starts `next start`, runs 3
    times on `/` and `/sign-in`, all assertions pass, and stops the server.
- PR #33's own `Nightly` run, 11 Dec 2026
  ([run 48753943448](https://github.com/madhukarverma/attendo-web/actions/runs/48753943448)):
  `e2e` 248 passed in 1.0 min (62 on each of `chromium`, `webkit`, `pixel-7`, `iphone-14`, axe
  included), `lighthouse` passed every assertion on 6 runs, `audit` passed. GitHub's check of
  `.github/dependabot.yml` passed.
- The plan's TG15 proof, a manual dispatch of `nightly.yml` on `main` after the merge, 11 Dec 2026
  ([run 48868914270](https://github.com/madhukarverma/attendo-web/actions/runs/48868914270)):
  `e2e`, `lighthouse` and `audit` all green. With the required checks green on every merge, this is
  the exit gate "all CI checks green on an empty app".
- Dependabot's first runs (12 Dec 2026): it installed Node 26.15.0 from `.nvmrc` and read pnpm
  10.34.9 from `packageManager`, so `engine-strict` doesn't stop it. Its first PR (#34) was titled
  "Bump ...", which commitlint refuses; ADR-0021 now says to lowercase such a title before merging.
- Final branch protection, 12 Dec 2026, set in the Owner's browser (the cloud session's proxy
  refuses that API; GitHub asked the Owner to confirm with an emailed code): a pull request before
  merging (no approvals needed, one person builds), the five required checks `ci`, `security`,
  `db`, `web (build and smoke)` and `pr (title, IDs, changeset)`, linear history, no force pushes,
  no deletions, and no bypass for admins. `GET /repos/.../branches/main` reports `protected: true`
  with those five checks, enforced for everyone. Also on: Dependabot alerts, malware alerts and
  security updates, and the dependency graph.

## TG16: keep-alive, backup, restore drill

- `scripts/keep-alive.mjs` and `.github/workflows/keep-alive.yml` (OPS-N-007), every 3 days, on
  dispatch and on PRs that change them. For staging and production it calls `public.health()`
  through the REST API with the public key; while a project has no migrations (404) it lists
  Storage buckets, which the Storage API reads from Postgres, so each project runs a real query
  either way. It also reads production's `/api/health`, which must say `db: "ok"` once production
  has `health()`. The four values are repository variables (public by design, SEC-S-002).
  9 `node --test` cases: both projects read, a foreign host refused, `health()` first, Storage only
  on a 404, paused or broken projects fail, the app required only once production has `health()`,
  and whole runs (`run()`): before migrations, production with `health()` but the app down, a
  paused production, a missing variable.
- Green on PR #36 once the four repository variables were set (12 Dec 2026, from the Supabase
  dashboards in the Owner's browser): run
  https://github.com/madhukarverma/attendo-web/actions/runs/48872410085 (attempt 2) logged
  "staging: database queried (storage)", "production: database queried (storage)" and "app
  /api/health: HTTP 503, db down (not required until production has its migrations)".
- Clarification d is updated in `stage-00-plan.md` to match: production now has a Vercel
  deployment, and staging has no stable public address (previews sit behind Vercel's protection),
  so both databases are pinged directly and the app check runs against production. Decided under
  the Owner's "decide without me" instruction.
- `.github/workflows/backup-reusable.yml` (16.4, D3 option 2): reads the server's major with the
  runner's `psql`, installs the matching `postgresql-client` (major pinned to the server, minor
  logged) and age 1.4.0 (tarball checked against its SHA-256; ADR-0021), then streams two dumps
  (the app's schemas; the app's data and `auth`, without Storage, `cron`, `net`, `pgmq` and
  `supabase_functions`, which come from the migrations) through `gzip` into `age -r`, uploads them
  as a 30-day artifact and logs only sizes and SHA-256 values. It accepts classic and
  post-quantum (`age1pq1`, age-keygen's default since 1.4) public keys; age 1.4.0 was checked
  locally to round-trip both through `gzip | age -r` and `age -d | gunzip`. The private
  `attendo-backups` repo calls it (caller in `docs/runbooks/restore.md`).
- `preview.yml` now reports `preview (headers and Lighthouse)` as a commit status on the previewed
  commit (pending, then success or failure, linked to the run), because a `repository_dispatch`
  run's own check sits on `main`'s commit. That makes 15.5 item 7 a requirable check; it joins
  the required checks after TG17's preview reports it. `actionlint` 1.7.12 passes on the changed
  workflows.
- `docs/runbooks/restore.md`: the Owner's setup (age key on USB, `attendo-backups`, session pooler
  addresses because GitHub's runners have no IPv6), the drill (staging backup, local decrypt,
  `supabase db reset --no-seed`, data load in one transaction with triggers off, row counts,
  profile, `supabase test db`, timings against RTO 4 h) and a real restore. (30 Dec 2026: a
  rehearsal showed `supabase test db` fails on restored rows; the drill now runs an RLS query.)
- Not yet proven: a green scheduled keep-alive run on `main`, the backup run, its artifact being
  visible only to the Owner, and the drill. The backup needs the Owner's age key and
  `attendo-backups`; the drill needs staging's migrations.

## TG17: CLAUDE.md, README, CONTRIBUTING, architecture, traceability

- `CLAUDE.md` rewritten to spec 15.9 in 93 lines: the map (every key folder and file, now with
  `README.md`, `CONTRIBUTING.md`, `docs/architecture.md` and `docs/traceability.md`), "Finding
  things", the twelve 0.4 rules plus the Owner's standing rules, a 0.2 summary, the commands (dev,
  test, e2e, database, release) and "Common tasks" for a feature module, a table, an RPC, a page,
  an error code, a notification kind and a design token. `scripts/check-claude-map.mjs` now also
  fails when the root `CLAUDE.md` reaches 100 lines (test "15.9 the root CLAUDE.md stays under
  100 lines").
- `README.md` (what it is, status, local setup with Node 26, pnpm, Docker and gitleaks, commands,
  links) and `CONTRIBUTING.md` (15.1 roles, 15.2 branches and commits, 15.3 pull requests, the
  15.5 gates and which check runs each, database changes, 15.7 releases).
- `docs/architecture.md`: section 4 as built, with the 4.1 diagram plus the proxy, a table of
  what exists after Stage 0 and what each later stage adds, a delivery diagram (CI, preview
  check, merges, staging migrations, nightly, keep-alive, backups), the 15.4 environments as they
  are today, the repository layout, the request path and the 4.4 to 4.8 rules.
- `docs/traceability.md`: 31 Stage 0 IDs, each with its test files, a CI gate's file, or a manual
  check (SEC-S-019, SEC-S-027, SEC-S-030), and the stage that delivered it.
- `scripts/check-traceability.mjs` (`pnpm check:traceability`, a step in the `ci` job): each row
  has the 0.3 ID shape, appears once and has a stage from 0 to 10; each listed test file has a
  test whose name contains the ID (test(), it() and describe() titles; pgTAP descriptions in SQL);
  disabled tests don't count (comments, .skip, .todo and .fixme, skipped suites, `{ skip }` and
  `{ todo }` options, pgTAP `skip()` and todo blocks, SQL inside dollar quotes); a non-test file
  must be one of the CI gates' files (workflows, Semgrep rules, `lighthouserc.cjs`,
  `apps/web/next.config.ts`) and mention the ID; a row without files says "Manual check: <how>";
  and every ID a test names has a row. 11 `node --test` cases, most of them deny cases.
  On this repository: "Traceability: 31 IDs, each with a named test or a manual check."

## TG18: threat model v1 and runbooks

- `docs/security/threat-model.md` (SEC-S-030): what Attendo protects, who might attack, a
  trust-boundary diagram, and STRIDE tables for the Stage 0 surface (the proxy and page access,
  headers, the health and internal routes, configuration and secrets, the base schema, CI/CD and
  the repository, third-party services), each mitigation naming its requirement ID and the test or
  file that proves it; one row for each planned module, which its stage expands; accepted risks;
  a review log that each stage adds a line to.
- `docs/runbooks/incident.md` (16.3): the SEV1 to SEV3 table with examples, then detect, assess,
  mitigate (Vercel Instant Rollback as it works on Hobby, feature flags, stopping cron jobs,
  rotation, Firewall, restore), communicate (the status page), fix (a normal PR with every gate),
  and a blameless postmortem within 3 days on the 20.5 template, with no personal data because the
  repository is public.
- `docs/runbooks/data-breach.md` (PRV-P-008): contain, assess, tell the Data Protection Board and
  each affected student without delay, the Board's full report within 72 hours (Rule 7 of the
  DPDP Rules, 2025, checked 12 Dec 2026), record; the breach record stays out of the public
  repository.
- `docs/runbooks/rotate-secrets.md` (20.1): when to rotate, the order (create, set, redeploy,
  check, revoke, note), a row for every 20.1 variable with where to create and set it and what
  rotating costs students, and the 2FA recovery codes.
- `docs/runbooks/free-tier.md` (OPS-N-006, 3.4): the free limits of each service with links
  (checked 12 Dec 2026), the weekly guard to come, the Owner's monthly Vercel usage check, and
  what to do above 80% and at 100%, never upgrading without the Owner.
- `docs/runbooks/supabase-paused.md` (3.2, OPS-N-007): why projects pause, GitHub's automatic
  disabling of schedules after 60 days without activity in a public repository and how to
  re-enable them, the signs of a pause, how to resume, and what to do past the dashboard's window.
- `docs/traceability.md`: manual rows for PRV-P-008 (the breach runbook) and OPS-N-006 (part: the
  runbook; the weekly job comes later), "33 IDs, each with a named test or a manual check".
- Reviewer pass (SEC-S-030's manual check): 3 Blocking findings fixed (a fix reaches production
  through the Release workflow from Stage 1, never by promoting a `main` build; the breach record
  stays offline, never in git; traceability rows), and all 11 Non-blocking ones taken.
- `CLAUDE.md` map: the six runbooks and `docs/security/` (94 lines; `pnpm check:map` passes).

## Follow-up: the automatic preview run (12 Dec 2026)

- Vercel's `repository_dispatch` events were off in the project's Git settings; turned on in the
  Owner's browser, after which PR #38's deployments started `preview.yml` by themselves.
- Those runs failed the address check: Vercel shortens commit addresses to
  `attendo-<hash>-madhukarvermas-projects.vercel.app` (its anti-phishing rule for project names
  that look like domains), while branch addresses keep `attendo-web-git-...`. The check now takes
  both prefixes and still requires this team's suffix (checked locally: both real addresses pass;
  another prefix, another team, `http://`, a trailing domain and a two-line value are refused).
  Until this merged, each PR's check was run by hand with the branch address.
- `preview (headers and Lighthouse)` became a required check on `main` on 12 Dec 2026 (the
  Owner's browser, after GitHub's sudo confirmation), so `main` now has six.

## TG19: exit gates, evidence and close

Collected on 12 Dec 2026 (IST) in a Linux cloud session and the Owner's Chrome. `main` was at
2e0ff6b (PR #39); its tree is identical to 8922b27, PR #39's head, so a check on either proves the
same code. Each row names the commit it ran on.

### Exit gates

| Gate (spec 18, Stage 0) | Result | Proof |
|---|---|---|
| All CI checks green on an empty app | Pass | [CI on `main` at 2e0ff6b](https://github.com/madhukarverma/attendo-web/actions/runs/48901982603): `ci`, `security`, `db`, `web (build and smoke)`, each on a fresh checkout with `pnpm install --frozen-lockfile` (this is the plan's end-of-stage run: lint, typecheck, tests, `supabase start`, `db reset`, `test db`, build, Playwright smoke). `pr (title, IDs, changeset)` and the preview check: green on [PR #39](https://github.com/madhukarverma/attendo-web/pull/39) at 8922b27. [Nightly](https://github.com/madhukarverma/attendo-web/actions/runs/48868914270) (four browsers, Lighthouse, audits) green on `main` at 9e6703b. [Keep-alive](https://github.com/madhukarverma/attendo-web/actions/runs/48902272105) green on `main` at 2e0ff6b: both databases queried; production's `/api/health` answered 503 "db down", which is expected until production has migrations and isn't required yet (plan clarification d) |
| A preview renders the placeholder home with security headers grade A | Pass | [Preview check](https://github.com/madhukarverma/attendo-web/actions/runs/48901647324) on PR #39's preview (Vercel deployment 4FnMsWCN4, commit 8922b27, through the branch address): "/: every SEC-S-028 header and CSP rule holds", the same for `/sign-in`, and Lighthouse's assertions on both (3 runs each) pass. That is D6 option 1, the automated grade. The manual securityheaders.com scan (D6) was also run on production (`attendo-web-lovat.vercel.app`, the same code) on 12 Dec 2026, 5:36 AM IST: `/` grade A (capped by `'unsafe-inline'` in the static pages' `script-src`, ADR-0023), `/sign-in` grade A+. Repeat it on the first Stage 1 production deploy |
| `supabase test db` passes | Pass | The `db` job on `main` at 2e0ff6b: 6 files, 133 tests, "All tests successful", "Result: PASS" (RLS coverage, profiles, platform roles, audit log, flags/jobs/health, role matrix) |
| The contrast test passes | Pass | At 2e0ff6b, `packages/ui` `src/color/contrast.test.ts` and `oklch.test.ts`: 89 tests pass, every listed pair in light and dark (text 4.5:1; status, focus ring and input border 3:1) |
| STATUS.md shows Stage 0 done | After your UAT | STATUS shows "Awaiting the Owner's UAT" until you say "accepted" |

Required checks on `main` since 12 Dec 2026: `ci`, `security`, `db`, `web (build and smoke)`,
`pr (title, IDs, changeset)` and `preview (headers and Lighthouse)`.

Found by the manual scan: production's `/` carries `access-control-allow-origin: *`, which Vercel's
CDN adds to pre-rendered pages; `/sign-in` (rendered per request) doesn't. SEC-S-017 forbids it on
any route, and the end-to-end test can't see it because it runs on `next start`. Harmless on a
public page without credentials, but against the rule: STATUS open issues tracks the fix (the
header check learns to look for it, then a config override) before Stage 1 goes live.

### The preview

![The placeholder home on PR #39's preview, dark theme (Chrome set to dark)](evidence/stage-00-preview-home-dark.jpg)

Taken in the Owner's Chrome at 5:28 AM IST, when the branch address served deployment 4FnMsWCN4
(8922b27); Vercel's sign-in passes its protection. The light theme is part of your UAT.

### Build-log review (SEC-S-027)

Done in the Owner's Chrome on 12 Dec 2026, on the preview build of 8922b27 (Vercel ›
attendo-web › deployment 4FnMsWCN4 › Deploy Logs, 106 lines). The 95 non-blank lines were
extracted; a script searched each one for secret shapes (Supabase secret and publishable keys,
JWTs, Turnstile keys, Upstash hosts and tokens, Sentry ingest hosts, Postgres connection strings,
long base64 runs, any `SECRET`, `TOKEN`, `PASSWORD` or `_KEY` followed by `=` or `:`,
`supabase.co`, the bypass header) and found none, and the lines outside the route table were read:
the clone, the install, Next.js 16.5.1's build summary and the upload. Builds run in `iad1`
(Vercel's default build region); functions run in `bom1` (`vercel.json`), and builds handle no
personal data. Repeat the review with the Owner on the first Stage 1 build, which has more
environment values.

### Still to do (your steps)

- The restore drill and its timings: wait on your age key, the private `attendo-backups`
  repository and staging's first migrations (`docs/runbooks/restore.md`, TG9 and TG16 steps in
  STATUS). The first weekly backup and its private artifact come with them.
- The TypeScript language server: `npm install -g typescript-language-server typescript` in a
  Start-menu PowerShell; then Claude checks that the LSP plugin answers.
- UAT: open the preview and see the placeholder home in light and dark; see `main` green in
  Actions; see branch protection in Settings › Branches (six required checks); see the backup
  artifact and its privacy (after the drill); run `/status`. Then say "accepted".
