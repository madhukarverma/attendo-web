# Attendo Web

A free PWA for NIT Trichy MCA 2026-29 students: attendance per subject (75% rule), timetable,
calendar, class groups, tasks, focus timer, grades, friends, push reminders. Built stage by stage
from the spec; Stage 1 is live since release 0.1.0, Stage 0 awaits the Owner's UAT. Status: `docs/stages/STATUS.md`.
Audience: one batch, MCA Semester I, then Semester II from 4 Jan 2027 (spec 1.2). Stack: pnpm and
Turborepo on Node 26; Next.js 16 (React 19, React Compiler, Tailwind 4, next-intl) on Vercel;
Supabase (Postgres, RLS, Auth); Dexie offline sync; Upstash, Turnstile, Sentry (all free tiers).

## Map: where things live

| Folder or file | What's inside | Open it when |
|---|---|---|
| `docs/ATTENDO_WEB_SPEC.md` | The single source of truth: rules (0), stack, architecture, formulas, data model, features, design, security, process, stages (18) | Always, before planning any work |
| `docs/architecture.md`, `docs/traceability.md`, `docs/error-codes.md` | Section 4 as built, with diagrams; every requirement ID with its tests and stage (`pnpm check:traceability`); every error code in use, where it shows and what raises it | How the pieces fit; adding a requirement ID or its test; adding an error code |
| `README.md`, `CONTRIBUTING.md` | Local setup and commands; branches, commits, PRs, gates, releases | Setup questions, process questions |
| `docs/stages/`, `docs/releases/` | `STATUS.md` (the handoff note), `stage-00-plan.md` (D1 to D7, TG1 to TG19), `stage-00-evidence.md` (proof per task group), `evidence/` (its screenshots), `stage-01-plan.md` (D1 to D9, TG1 to TG16), `stage-01-evidence.md` (its proof and exit gates), `stage-02-plan.md` (D1 to D7, TG1 to TG14), `stage-02-evidence.md`, `stage-03-plan.md` (D1 to D5, TG1 to TG14), `stage-04-plan.md` (D1 to D4, TG1 to TG16); one file per release (15.7) | Start and end of every session, any stage task; after a release |
| `docs/adr/` | Decision records; `README.md` indexes them, `0021-pinned-versions.md` lists every pinned version | Choosing or upgrading a dependency, before re-deciding anything |
| `docs/runbooks/` | `incident.md` (16.3, a broken service worker, postmortems), `data-breach.md` (PRV-P-008, DPDP), `rotate-secrets.md` (20.1), `free-tier.md` (OPS-N-006), `supabase-paused.md`, `restore.md` (backups, the drill) | Something is down or leaked, a limit nears, a key changes, restoring data |
| `docs/security/` | `threat-model.md`: STRIDE per module (SEC-S-030), a review-log line each stage | Any change to auth, access, secrets, CI or a new module |
| `docs/ACCOUNTS_SETUP.md`, `docs/legal/` | The Owner's free accounts, local tools and where each key goes; the privacy policy and terms that /privacy and /terms show, with `CHANGELOG.md` (its newest date is `TERMS_VERSION`) | Accounts, env vars, local setup; changing the policy or the terms |
| `seed/` | NIT Trichy data, copied unchanged (spec 6.9); `supabase/seed/` holds the SQL made from it | Seeding, anything about courses or dates |
| `apps/web/` | The Next.js 16 app: routes in `src/app` (4.3), strings in `messages/en.json`, Playwright in `e2e/`, tests of the real parts together in `integration/` (ADR-0038); its own `CLAUDE.md` | Any page, route, string, env var or end-to-end test |
| `packages/core/` | Pure domain logic: the `Clock` (14.3), dates, row IDs (4.4.3), attendance (5.1), onboarding, password and name rules; its own `CLAUDE.md` | Reading the time, a date, row IDs, any section 5 or 8 rule |
| `packages/ui/` | Tokens (`tokens.css`), contrast maths, radius rule, motion registry, the 9.6 components (`src/components/`, `components.css`) with their stories and story checks, Storybook; its own `CLAUDE.md` | Any colour, type, spacing, radius, shadow or motion; any button, field, card, toast or navigation |
| `packages/db/` | Database types generated from the migrations (`pnpm db:types`; CI fails on drift), and strict Zod schemas of the synced rows in `src/schemas/` | Typing a query or RPC call, a synced row's checks |
| `packages/sync/` | The offline engine (4.4): Dexie, the outbox, push and pull, the sync chip, sign-out; its own `CLAUDE.md` | Anything that saves personal data, sync problems |
| `packages/config/` | ESLint preset (4.5 boundaries, SEC-S-009), Prettier, `tsconfig.base.json`, test reporters; `test/` proves them | Lint or TypeScript settings, a boundary rule |
| `supabase/` | CLI config, migrations, pgTAP tests, `templates/` (the auth emails), `seed/` (generated, never hand-edited); its own `CLAUDE.md` lists them and the commands | Any table, policy, RPC, migration, seed row or auth email |
| `scripts/` | The `@attendo/scripts` workspace: CI checks and the keep-alive, each proved in `test/` (`check-claude-map.mjs`, `check-traceability.mjs`, `check-public-env-leak.mjs`, `check-bundle-budgets.mjs`, `check-osv.mjs`, `check-pr-meta.mjs`, `check-headers.mjs`, `check-service-worker.mjs`, `keep-alive.mjs`, `lighthouse-failures.mjs`, `lighthouse-signed-in.mjs`), `release.mjs` (the Release workflow's checks and waits), `seed-from-csv.ts` (`pnpm seed:generate`), `seed-test-users.ts` (`pnpm seed:test-users`, the 14.3 users) and `brand-images.mjs` (the icons and share images); its own `CLAUDE.md` | A CI gate fails, adding a script, a seed CSV changes, a page title or the icon changes, a release |
| `tools/semgrep/` | Semgrep rules with deliberately bad test cases beside them (SEC-S-008, SEC-S-011) | Semgrep flags a line, adding a rule |
| `.github/` | `workflows/ci.yml` (jobs `ci`, `security`, `db`, `web`), `workflows/pr.yml`, `workflows/preview.yml` (a commit status on the PR), `workflows/nightly.yml`, `workflows/keep-alive.yml`, `workflows/backup-reusable.yml`, `workflows/db-staging.yml`, `workflows/release.yml` (15.7, the Owner starts it), `actions/supabase-migrate/` (migrations, then the seed, for both), `actions/local-supabase/` (the local stack with the test users, for the web job and the nightly e2e and Lighthouse); `dependabot.yml`, PR template, CODEOWNERS | CI fails, adding a gate, a release |
| Root configs | `package.json` scripts, `pnpm-workspace.yaml`, `turbo.json`, `knip.json`, `lighthouserc.cjs`, `vercel.json`, `commitlint.config.js` (scopes), `lint-staged.config.js`, `.husky/`, `.changeset/`, `.semgrepignore` | Workspace, commit hooks, commit scopes |
| `.claude/settings.json`, `.claude/hooks/` | Permissions and hooks: `guard.mjs` blocks whole-spec reads, .env writes and edits to merged migrations; `format.mjs` formats each edited file | A hook blocked you, changing what Claude may run |
| `.claude/rules/` | Path-scoped rules: `migrations.md`, `core.md`, `sync.md`, `features.md`, `internal-jobs.md` | Editing those folders |
| `.claude/agents/reviewer.md` | The read-only reviewer: 15.6 checklist, 0.4 rules, Blocking and Non-blocking findings | Before a PR merges (15.1) |
| `.claude/skills/` | `status/` (/status progress bars), `handoff/` (/handoff updates STATUS.md), `apple-design/` (motion, 9.8), `animation-performance/` | Where things stand, end of a task group, anything that moves |
| `MIGRATION_HANDOFF.md`, `docs/handoff/` | The move to a new Claude account (14 Dec 2026): current work, service wiring, env var names, decisions and dead ends, Claude setup, dashboard-only gaps; archive once settled | First sessions after the move, any service or env var question |

Feature modules live in `apps/web/src/features/<module>/` (4.5); `apps/web/CLAUDE.md` maps them.

## Finding things (keep context small)

- Read the map first and open only the file the task needs; never scan a folder the map covers.
- Never read the spec whole (about 41k tokens): `grep -n '^#' docs/ATTENDO_WEB_SPEC.md`, then
  read the sections you need. Never read `seed/nitt_mca_curriculum.csv` whole: search by course.
- A folder with many files or its own rules gets a short `CLAUDE.md` of its own.

## Rules (spec 0.4; never broken)

1. No secrets, keys, `.env` files or real user data in git; `.env.example` has empty values.
2. Never disable, skip or delete a test to make a build pass. Fix the cause.
3. Never bypass a 15.5 gate or merge with a red check.
4. The service-role key only in `apps/web/src/server/internal/**`, each use guarded (SEC-S-011).
5. No dependency outside spec 3.3 without an ADR the Owner approves.
6. Database changes only as new migrations; never edit an applied one.
7. No em dash, emoji icon or stack trace in a user-facing string.
8. Never auto-mark attendance; it is always the student's own action.
9. No notification without the user's opt-in for that type.
10. Never log personal data (names, emails, messages, marks, attendance) or send it to Sentry.
11. TypeScript `strict`; no `any` or `@ts-ignore` without a reason comment and an issue link.
12. Keep this file accurate: update the map in the same change that adds, moves or renames.

Also: only free-tier services (stop and ask if something costs money); never ask the Owner to
paste a secret in chat (name the variable and where it goes, 20.1); ask questions in chat, never
inside files.

## Stage protocol (spec 0.2)

Read the stage (18) and its sections; plan with IDs, files and tests; wait for the Owner's
approval; build one task group per PR on a short branch, with every gate passing locally; record
evidence in `stage-NN-evidence.md`; the Owner runs UAT; release (15.7). One stage at a time.

## Commands

- Dev: `pnpm dev` (http://localhost:3000), `pnpm storybook` (http://localhost:6006).
- Test: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:map`, `pnpm check:traceability`,
  `pnpm knip`, `pnpm build`. Seed SQL after a CSV edit: `pnpm seed:generate`.
- Local stack: `pnpm --filter @attendo/web test:integration`, `test:smoke`, `test:e2e`; see apps/web.
- Database: `pnpm exec supabase start`, `pnpm exec supabase db reset`, `pnpm exec supabase test db`,
  `pnpm db:types`. Never `link`, `db push`, `--linked` or `--remote`.
- Deploy: `main` goes to staging, a release to production (15.7); `pnpm changeset` per user-facing PR.

## Common tasks (open in this order)

- Feature module: spec 4.5 and its section 8 entry, `.claude/rules/features.md`, rules in `packages/core/src/<area>/`, `apps/web/src/features/<module>/index.ts`, `messages/en.json`, then `commitlint.config.js` if the scope is new.
- Table: spec 6 and 6.7, `.claude/rules/migrations.md`, `pnpm exec supabase migration new`, pgTAP in `supabase/tests/` (and `050_role_matrix.test.sql`), `pnpm db:types`, `supabase/CLAUDE.md`.
- RPC: spec 4.6, `.claude/rules/migrations.md`, a migration with `SECURITY DEFINER`, a permission check first and `SET search_path`, pgTAP, `pnpm db:types`, the feature's `server/` or `queries.ts`.
- Page: spec 4.3, a route file in `apps/web/src/app` that only composes features, `src/lib/routing/access.ts`, `e2e/routes.ts`, `messages/en.json`.
- Error code: spec 17, `docs/error-codes.md`, `errors.<CODE>` and its help texts (`publicSite.helpError.codes.<CODE>`) in `messages/en.json`, `errorResponse()` in `src/lib/errors.ts`.
- Notification kind: spec 8.7 and 5, `.claude/rules/internal-jobs.md`, a migration, `packages/core/src/notifications/`, the minute job in `apps/web/src/server/internal/`, settings strings.
- Design token: spec 9.2 to 9.5, `packages/ui/CLAUDE.md`, `packages/ui/tokens.css`, the contrast test, the Foundations stories.

## Every session

Start: run `node .claude/skills/status/progress.mjs` and say which stage and task group is next;
stage work also reads the spec sections the stage lists and STATUS.md's `How things work now` and
`Open issues`. End of a task group: run the `reviewer` subagent on the PR diff and fix every
Blocking finding; once merged, `/handoff` updates STATUS.md.
