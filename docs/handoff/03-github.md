# 3. GitHub: branches, CI and Actions

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). Process rules in full: `CONTRIBUTING.md`
and spec 15.

## Repository

- `madhukarverma/attendo-web`. It was **public** from 25 Nov to 14 Dec 2026 on purpose: GitHub's
  free plan gives branch protection, unlimited Actions minutes, and free secret scanning with push
  protection only to public repositories (`docs/ACCOUNTS_SETUP.md` 1). On 14 Dec the Owner asked
  to make it **private** for the account move. While it is private on the free plan:
  - the `main` protection rules below are kept but **not enforced** (nothing stops a direct push
    or a merge with red checks, so follow the rules by hand);
  - Actions get 2,000 free minutes a month (the nightly four-browser run and the keep-alive use
    the most; turn the nightly off or make the repository public again before building in
    earnest);
  - GitHub's secret scanning and push protection stop (gitleaks still runs before each commit and
    in CI);
  - Vercel's Hobby plan documents that, for a private repository, it deploys only commits whose
    author is the Vercel account's owner. In practice, after the switch on 14 Dec, a commit
    authored as Claude on PR #57 (`c1768bd`) still got a successful preview. If a preview is ever
    refused for this reason, author commits as the Owner's GitHub identity or make the repository
    public again.
  Making it public again restores all of this at once (`docs/ACCOUNTS_SETUP.md` 1 explains why it
  was public). No secret is ever committed; gitleaks runs before each commit and in CI.
- Default branch `main`, protected: the six required checks below, linear history, rules apply to
  admins too (enforced only while public, or on a paid plan). PRs are squash-merged (commits on
  `main` end in `(#NN)`).
- CODEOWNERS names the Owner for everything (spec 15.1).

## Branch strategy

- Trunk-based (ADR-0019): one short branch and one PR per task group, merged when every check is
  green and the `reviewer` subagent has no Blocking finding.
- The plans name branches like `feat/stage1-settings`; Claude cloud sessions are assigned
  `claude/project-thread-<id>` branches instead. Either is fine.
- Conventional Commits with a scope from `commitlint.config.js` (feature modules such as `auth`,
  `public-site`; areas such as `web`, `db`, `ci`, `docs`, `stage1`). Header at most 100 characters,
  lowercase subject.
- PR body: a `## Requirement IDs` heading listing IDs (`AUTH-F-001`), ADRs or spec sections, or
  "None: reason". A PR that touches user-facing paths (`apps/web/src`, `apps/web/messages`,
  `apps/web/public`, `packages/ui/src`, `packages/core/src`, tests excluded) needs a
  `.changeset/*.md` or a "No changeset: reason" line. `scripts/check-pr-meta.mjs` enforces both.
- Since 17 Dec 2026 Vercel deploys the `production` branch to production, and only the Release
  workflow moves it (spec 15.4 and 15.7, Stage 1 TG15, `release.yml`).

## Workflows (`.github/workflows/`)

| File | Runs on | What it does |
|---|---|---|
| `ci.yml` | PRs to `main`, pushes to `main` | Job `ci`: Prettier check, lint, typecheck, tests with coverage, `seed:check`, `check:map`, `check:traceability`, Storybook build and story checks, knip, `pnpm audit --audit-level=high`. Job `security`: gitleaks 8.30.1, Semgrep 1.189.0 (rules in `tools/semgrep/`), OSV-Scanner v2.7.1. Job `db`: local Supabase (database and Auth only), `db reset` (migrations and seed), seed applied a second time, pgTAP, type drift. Job `web (build and smoke)`: the local Supabase stack with the 14.3 test users (`.github/actions/local-supabase`), a build against it (placeholders for Upstash and Turnstile), the public-env leak check, bundle budgets, Playwright smoke on Chromium. Turbo uses `--affected` on PRs and `--force` on `main`. |
| `pr.yml` | PRs to `main` (also on body edits) | Job `pr (title, IDs, changeset)`: commitlint on the title, then `check-pr-meta.mjs`. |
| `preview.yml` | `repository_dispatch` from Vercel, or by hand | Job `preview (headers and Lighthouse)`: security headers and Lighthouse (mobile, 95 or more; 100 on `/` for A11y, Best Practices, SEO) on the Vercel preview, through the bypass secret. Reports as a commit status on the PR's head. |
| `nightly.yml` | 02:00 IST daily, by hand, PRs that change it, called by `release.yml` | Playwright on Chromium, WebKit, Pixel 7 and iPhone 14 against the local Supabase stack with the 14.3 test users; Lighthouse on a local production build (the public pages, and `/app` as a seeded student on its own stack, `scripts/lighthouse-signed-in.mjs`); `pnpm audit` and OSV. |
| `release.yml` | By hand from `main` (the Owner) | Spec 15.7: runs `nightly.yml` on the commit, then checks `main`'s CI, the version a version PR set (ADR-0031), production's pending migrations and the backup; a dry run (the default) stops there. A real run tags, migrates and seeds production, fast-forwards `production` and checks its health, headers and public pages (the Playwright tests tagged `@production`), then publishes the GitHub Release. |
| `keep-alive.yml` | Every third day at 09:47 IST, by hand, PRs that change it | `scripts/keep-alive.mjs` queries both Supabase projects so the free tier doesn't pause them, and reads production's `/api/health`. |
| `db-staging.yml` | Pushes to `main`, by hand | In environment `staging`: applies migrations, then the seed, to `attendo-staging`, through `.github/actions/supabase-migrate` (shared with `release.yml`). Fails while staging's database password is refused (see Secrets below). |
| `backup-reusable.yml` | Called from another repository | Encrypted weekly `pg_dump` with age. Meant to be called from a private `attendo-backups` repository that does not exist yet (Owner step, `docs/runbooks/restore.md`). |

Required checks on `main` (verified 14 Dec 2026): `ci`, `security`, `db`, `web (build and smoke)`,
`pr (title, IDs, changeset)`, `preview (headers and Lighthouse)`.

Actions are pinned by commit SHA with the version in a comment. Read a tag's SHA with
`git ls-remote --tags https://github.com/<owner>/<repo>`.

## Dependabot

Weekly on Monday 06:00 IST, npm (minor and patch grouped, majors alone) and GitHub Actions
(grouped), with a 3-day cooldown. Security updates are on. Titles come as Conventional Commits with
the `deps` scope and must be lowercase to pass `pr.yml`.

## Local git hooks (`.husky/`)

- `pre-commit`: lint-staged (Prettier and ESLint on staged files), then
  `gitleaks git --pre-commit --staged`. It fails closed when gitleaks is missing.
- `commit-msg`: commitlint.

The hooks are set up by `pnpm install` (the `prepare` script runs husky).

## Secrets, variables and environments

Names only. Where each goes is in [09-env-vars.md](09-env-vars.md).

- Repository secret: `VERCEL_AUTOMATION_BYPASS_SECRET` (set 12 Dec 2026).
- Repository variables: `SUPABASE_STAGING_URL`, `SUPABASE_STAGING_PUBLISHABLE_KEY`,
  `SUPABASE_PRODUCTION_URL`, `SUPABASE_PRODUCTION_PUBLISHABLE_KEY` (set 12 Dec 2026).
- Environment `staging`: holds `SUPABASE_DB_URL` (pasted 17 Dec 2026; its database password was
  refused, so a reset and a new paste are pending).
- Environment `production` (made 17 Dec 2026, protected branches only): holds `SUPABASE_DB_URL`
  for the Release workflow; `BACKUPS_DISPATCH_TOKEN` joins it before the first release with users
  (`docs/runbooks/restore.md`, step 5). No Supabase access token is needed: the CLI reaches each
  database with `SUPABASE_DB_URL` alone.
- Planned: `SENTRY_AUTH_TOKEN` (once releases upload source maps), `BACKUP_AGE_PUBLIC_KEY`.

## How Claude reaches GitHub

Claude cloud sessions use the Claude GitHub App on this repository plus `gh api` (REST only; the
cloud proxy refuses GraphQL, `gh pr` and `gh issue`, and the branch protection and Actions
settings paths). Branch protection was changed in the Owner's own browser. A new Claude account
needs the GitHub connection and the app installation again (see
[11-claude-code-setup.md](11-claude-code-setup.md)).
