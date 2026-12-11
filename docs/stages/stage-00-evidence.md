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

