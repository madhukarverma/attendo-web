# Attendo Web

A free web app (PWA) for NIT Trichy MCA 2026-29 students: attendance per subject (75% rule),
timetable and calendar, class groups, tasks, focus timer, grades (SGPA/CGPA), friends, push
reminders. Built stage by stage from the spec. Stage 0 (Foundations) is in progress: the
workspace, toolchain, CI, database base schema and the Next.js app skeleton exist; no features yet.

## Map: where things live

| Folder or file | What's inside | Open it when |
|---|---|---|
| `docs/ATTENDO_WEB_SPEC.md` | The single source of truth: rules for you (section 0), stack, architecture, domain formulas, data model, features, design, security, process, stages (section 18) | Always, before planning any work |
| `seed/` | NIT Trichy data: institution, terms, courses with credits, curriculum, two academic calendars, grading. Copied unchanged; see spec 6.9 | Seeding the database, anything about courses or dates |
| `.claude/skills/apple-design/` | The Owner's motion and gesture skill (the "Apple" motion mode, spec 9.8) | Animations, gestures |
| `.claude/skills/animation-performance/` | Keeping animations cheap | Anything that moves |
| `.claude/settings.json` | Permissions (denied reads of build output and the lockfile, denied hosted Supabase changes), hook registration, the TypeScript LSP plugin | Changing what Claude may run or read |
| `.claude/hooks/` | `guard.mjs` blocks whole reads of the spec and curriculum, writes to .env files and edits to merged migrations; `format.mjs` runs Prettier and `eslint --fix` on each edited file; `test/` proves both | A hook blocked you, or changing a hook |
| `scripts/` | Repo scripts in Node, each proved in `test/` (fixtures in `test/fixtures/`): `check-claude-map.mjs` (every CLAUDE.md map path exists), `check-public-env-leak.mjs` (SEC-S-001), `check-bundle-budgets.mjs` (PERF-N-003, ADR-0026), `check-osv.mjs` (SEC-S-029), `check-pr-meta.mjs` (requirement IDs and changeset, 15.5), `check-headers.mjs` (SEC-S-028 headers grade A on a URL, D6), `keep-alive.mjs` (OPS-N-007: each Supabase project runs a query) | A CI gate fails, adding a script |
| `tools/semgrep/` | Semgrep rules (`*.yml`) with their test cases beside them (`*.ts`, `*.sql`: deliberately bad code, ignored by ESLint and knip): no string-built SQL, no `EXECUTE` with input, the service-role key only in `apps/web/src/server/internal/` | Semgrep flags a line, adding a rule |
| `.claude/rules/` | Path-scoped rules Claude Code loads for matching files: `migrations.md` (Supabase migrations and pgTAP tests), `core.md`, `sync.md`, `features.md`, `internal-jobs.md`. Each names its paths in `paths:` | Editing those folders; a spec section a rule cites changed |
| `.claude/agents/reviewer.md` | The read-only reviewer subagent: 15.6 checklist and 0.4 rules, Blocking and Non-blocking findings with file:line | Reviewing a PR before it merges (15.1) |
| `.claude/skills/status/` | The /status skill: progress bars per stage and task group from STATUS.md (`progress.mjs`, tested in CI) | Asked where things stand |
| `.claude/skills/handoff/` | The /handoff skill: updates STATUS.md (boxes, stage state, next action, Owner steps, open issues) | End of a task group or session |
| `docs/ACCOUNTS_SETUP.md` | The Owner's checklist for the free accounts, local tools and where each key goes | The Owner asks about accounts, env vars or local setup |
| `docs/stages/STATUS.md` | The handoff note: which stage and task group is done, in progress, next; Owner steps; open issues | Start and end of every session |
| `docs/stages/stage-00-plan.md` | The approved Stage 0 plan: decisions D1 to D7, versions, task groups TG1 to TG19 | Working on any Stage 0 task group |
| `docs/stages/stage-00-evidence.md` | Proof for each Stage 0 task group and exit gate | Recording or checking a gate |
| `docs/runbooks/` | Operations runbooks: `restore.md` (backups, the `attendo-backups` caller, the restore drill) | Backups, restoring data |
| `docs/adr/` | Architecture decision records: `README.md` indexes them (0001 to 0023 are the locked decisions of spec 2) and says how to add one; `0021-pinned-versions.md` lists every pinned version | Choosing or upgrading a dependency, any lasting decision, before re-deciding anything |
| `packages/config/` | Shared ESLint preset (4.5 boundaries, SEC-S-009, rule 0.4.11), Prettier, `tsconfig.base.json` and `reporters.js` (quiet Vitest and Playwright output locally, GitHub reporters in CI); `test/` proves them | Lint or TypeScript settings, a boundary rule |
| `packages/core/` | `@attendo/core`: pure domain logic. Now the `Clock` (14.3) and row IDs (4.4.3); its own `CLAUDE.md` lists the files | Reading the time, creating row IDs, any section 5 rule |
| `packages/ui/` | `@attendo/ui`: design tokens (`tokens.css`), OKLCH contrast maths, the concentric radius rule, the motion registry and Storybook (Foundations stories); its own `CLAUDE.md` lists the files | Any colour, type, spacing, radius, shadow or motion; the contrast test (A11Y-N-002); Storybook |
| `supabase/` | Supabase CLI 3 config, migrations and pgTAP tests; its own `CLAUDE.md` lists the files and commands | Any table, policy, RPC or migration |
| `packages/db/` | `@attendo/db`: database types generated from the migrations (`pnpm db:types`; CI fails on drift) | Typing a query or RPC call |
| `apps/web/` | The Next.js 16 app: routes in `src/app` (spec 4.3), strings in `messages/en.json`, Playwright smoke set in `e2e/`, `.env.example` with every 20.1 name; its own `CLAUDE.md` says which file to open | Any page, route, layout, string, env var or end-to-end test |
| `.github/` | CI workflow (15.5 gates: `ci`, `security`, `db` and `web` jobs), `workflows/pr.yml` (PR title, requirement IDs, changeset; reruns when the body is edited), `workflows/preview.yml` (header check and Lighthouse CI on each Vercel preview, started by Vercel's `repository_dispatch` event, with the bypass secret; reports the commit status `preview (headers and Lighthouse)` on the PR's commit), `workflows/nightly.yml` (02:00 IST: the full Playwright set on Chromium, WebKit, Pixel 7 and iPhone 14, Lighthouse on a local build, `pnpm audit` and OSV), `dependabot.yml` (weekly, grouped), `workflows/keep-alive.yml` (every 3 days, OPS-N-007), `workflows/backup-reusable.yml` (encrypted `pg_dump`, called from the private `attendo-backups` repo, 16.4), `workflows/db-staging.yml` (migrations to staging on merge), PR template, CODEOWNERS | CI fails, adding a gate |
| Root configs | `package.json` scripts, `pnpm-workspace.yaml`, `turbo.json`, `knip.json`, `.semgrepignore` (what Semgrep skips), `lighthouserc.cjs` (Lighthouse CI, PERF-N-002), `vercel.json` (Vercel builds `apps/web` from the repo root), `commitlint.config.js` (scope list), `lint-staged.config.js`, `.husky/` (pre-commit gitleaks), `.changeset/` | Workspace, commit hooks, commit scopes |

`packages/sync` comes in Stage 1 (clarification j).

## Finding things (keep context small)

- Read the map first and open only the file the task needs.
- Never scan a whole folder when the map says where to look.
- Never read `docs/ATTENDO_WEB_SPEC.md` whole (about 41k tokens). List its headings with
  `grep -n '^#' docs/ATTENDO_WEB_SPEC.md`, then read only the sections the task needs.
- Never read `seed/nitt_mca_curriculum.csv` whole (about 37k tokens). Search it by course code.
- A folder with many files or its own rules gets a short `CLAUDE.md` of its own: what each file
  is, and which one to open for which kind of question.
- When a folder or key file is added, moved or renamed, update the map in the same change.

## Rules (full list: spec section 0)

- Follow the stage protocol in spec 0.2: plan first, wait for the Owner's approval, then build.
- One stage at a time. Never start the next stage until the current one is accepted.
- Never commit secrets or `.env` files. Never ask the Owner to paste secret values in chat:
  name the variable and where it goes (spec 20.1); the Owner enters it in the dashboard.
- Never skip a test or a gate to make a build pass.
- Only free-tier services (spec 3). If something would cost money, stop and ask.
- Ask the Owner questions in chat, never inside the spec or other files.
- The audience is one batch: MCA Semester I, then Semester II from 4 Jan 2027 (spec 1.2).

## Start of every session

1. Read this file, then `docs/stages/STATUS.md` (`/status` shows it as progress bars).
2. Read the spec sections the current stage lists.
3. Say which stage you're on and what's next before doing anything.

## End of every task group

1. Run the `reviewer` subagent on the PR's diff (15.1) and fix every Blocking finding.
2. Once it merges, run `/handoff` to update `docs/stages/STATUS.md`.
