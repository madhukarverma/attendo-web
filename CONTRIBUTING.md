# Contributing

How work gets into Attendo Web: branches, commits, pull requests, the gates every pull request
passes, and releases. The rules come from spec section 15; when this page and the spec differ,
the spec wins. Setup is in [README.md](README.md).

## Roles (15.1)

- **Owner:** approves each stage plan, accepts UAT, approves production releases, owns legal text
  and data inputs, and enters every secret value in the dashboards.
- **Engineer (Claude):** plans, builds, tests, documents, opens pull requests, prepares releases.
- **Reviewer:** a separate review pass with a fresh context (the `reviewer` subagent in
  `.claude/agents/`), then the Owner for production releases.

Work follows the stage protocol (spec 0.2): plan first, the Owner approves, build one task group
per pull request, record evidence, the Owner runs UAT, release. One stage at a time.

## Branches (15.2)

- Trunk-based. `main` is protected: changes land only through pull requests, history stays
  linear, no force pushes, and these checks must pass: `ci`, `security`, `db`,
  `web (build and smoke)` and `pr (title, IDs, changeset)`; `preview (headers and Lighthouse)`
  joins them once the Owner adds it in the branch settings. No approving review is required, because the pull requests
  come from the Owner's own account; the review is the reviewer pass.
- Branch names: `feat/<stage>-<slug>`, `fix/<slug>`, `chore/<slug>`, `docs/<slug>`, at most 3 days
  old.

## Commits

- Conventional Commits, checked by commitlint: `feat(attendance): add swipe undo`. The scope is a
  feature module (spec 4.5) or an area; the list is in `commitlint.config.js`. Lowercase subject,
  header at most 100 characters.
- The pre-commit hook runs gitleaks on the staged changes and lint-staged (Prettier, ESLint).
  Never skip it.
- Never commit secrets, `.env` files or real user data (rule 0.4.1). `.env.example` lists every
  name with an empty value.

## Pull requests (15.3)

- Fill in `.github/pull_request_template.md`: what and why, requirement IDs, screenshots for UI,
  test evidence, migration notes, rollback, changeset, and the 15.6 checklist.
- At most about 400 changed lines, not counting tests, snapshots and generated files. Split larger
  work.
- List every requirement ID the pull request implements. Every test name includes the IDs it
  proves (`test('ATT-F-003 undo restores the previous mark')`), and `docs/traceability.md` gets a
  row for each new ID (spec 0.3).
- Add a changeset (`pnpm changeset`) for anything users see; otherwise write "No changeset" and
  why.
- Run the `reviewer` subagent on the diff and fix every Blocking finding before merging.
- Squash-merge; the pull request title becomes the commit.
- Dependabot opens weekly grouped updates. Its titles start with a capital ("Bump ..."), which
  commitlint refuses: lowercase the title before merging. The next build pull request updates
  the pins in `docs/adr/0021-pinned-versions.md`. `@playwright/test` comes alone and red: that same
  build pull request moves it together with the story checks' image (ADR-0021).

## Gates (15.5)

Run them locally before opening a pull request:

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint                  # zero warnings, includes the boundaries and a11y rules
pnpm typecheck
pnpm test                  # unit tests with coverage gates, plus the tooling tests
pnpm check:map             # every CLAUDE.md map path exists (rule 0.4.12)
pnpm check:traceability    # every requirement ID has a named test (0.3)
pnpm knip                  # no unused files, exports or dependencies
pnpm audit --audit-level=high
node scripts/check-public-env-leak.mjs   # builds apps/web; no server-only value reaches the browser
node scripts/check-bundle-budgets.mjs    # after that build (PERF-N-003)
pnpm exec supabase start && pnpm exec supabase db reset && pnpm exec supabase test db
pnpm --filter @attendo/web test:integration   # on that stack: apps/web/integration/CLAUDE.md
pnpm --filter @attendo/web test:smoke    # on that stack with the test users: apps/web/CLAUDE.md
pnpm db:types && git diff --exit-code -- packages/db/src/types.gen.ts
```

gitleaks, Semgrep and OSV-Scanner run in the `security` job; locally, the pre-commit hook runs
gitleaks on each commit.

| Check on the pull request | What it runs |
|---|---|
| `ci` | Frozen install, format, lint, types, unit tests with coverage, tooling tests, map and traceability checks, Storybook build, knip, `pnpm audit --audit-level=high` |
| `security` | gitleaks over the whole history, Semgrep (`tools/semgrep/`), OSV-Scanner |
| `db` | A fresh local database with every migration, pgTAP, the RLS coverage check, generated types up to date |
| `web (build and smoke)` | The local Supabase stack with the 14.3 test users, the integration tests (ADR-0038), production build, bundle budgets, the public-env leak check, Playwright smoke set with axe and the journeys |
| `pr (title, IDs, changeset)` | Conventional title, requirement IDs listed, changeset or a reason |
| `preview (headers and Lighthouse)` | On the Vercel preview: security headers grade A, the service worker with every file on its list, Lighthouse mobile 95+ on public pages (a commit status from `preview.yml`; required once the Owner adds it) |

Never skip, disable or delete a test, and never bypass a gate (rules 0.4.2 and 0.4.3). Fix the
cause.

Also: `nightly.yml` runs the full Playwright set on Chromium, WebKit, Pixel 7 and iPhone 14,
Lighthouse on a local build, and the audits at 02:00 IST; `keep-alive.yml` queries both Supabase
projects every 3 days.

## Database changes

- Only as a new migration: `pnpm exec supabase migration new <name>`. Never edit a merged one
  (rule 0.4.6; a hook blocks it).
- Expand, then contract in a later release, so the deployed web version keeps working.
- Every table has RLS and a policy; every `SECURITY DEFINER` function checks permissions and sets
  `search_path`; pgTAP tests cover both. Read `.claude/rules/migrations.md` first.
- Never run `supabase link`, `db push`, `--linked` or `--remote` from a session. Staging gets
  migrations from `db-staging.yml` on merge; production from the Release workflow.

## Releases (15.7)

- SemVer: each accepted stage is a minor release (Stage 1 = 0.1.0); fixes are patches; Stage 10
  ends with 1.0.0. Stage 0 has no release.
- First merge the open Dependabot updates of what the app ships, or say in the release's record
  why not. `pnpm audit` and OSV can lag: on 23 Dec 2026 neither listed the eight advisories that
  Next.js had fixed on 15 Dec.
- Then `changeset version`, in a pull request of its own titled `chore(release): X.Y.Z`: run
  `pnpm changeset version`, which uses up every changeset, sets `apps/web`'s version and writes
  `apps/web/CHANGELOG.md` (which `/changelog` shows from Stage 1 TG16 on). `main` takes changes only
  through pull requests, so the workflow can't commit this itself (ADR-0031).
- Then the Owner starts Actions › Release › Run workflow on `main` (`release.yml`), or Claude does
  on the Owner's word for that release (as for 0.1.0). Every run first runs the nightly checks on
  the commit (`nightly.yml`: the full Playwright set on four browsers, Lighthouse and the audits,
  about 8 minutes). Left as a dry run, it then only checks: `main`'s CI is green, a version is ready
  (no changeset left, not 0.0.0, no tag on another commit; a dry run warns and goes on when it
  isn't), production's pending migrations (listed in the log) and, once production has users, that
  `attendo-backups` can back it up. Unticked, it also asks `attendo-backups` for a production backup
  and waits for it (16.4), tags `vX.Y.Z`, migrates and seeds production, fast-forwards the
  `production` branch (Vercel deploys it), waits until `/api/health` reports the release, checks
  production's security headers and runs the smoke set's read-only checks of the public pages there
  (`@production`), then publishes the GitHub Release with the changelog's notes. No source maps are
  built or uploaded yet (ADR-0031), so none are served. A run that fails part way can be started
  again: it finds its own tag and goes on.
- Rollback: Vercel's instant rollback for the web; forward-fix migrations for the database. A
  destructive migration needs a written rollback plan and a backup right before
  (`docs/runbooks/restore.md`).
- After a release: watch Sentry and uptime for 30 minutes, then record it in
  `docs/releases/vX.Y.Z.md`.
