# Status

The handoff note between sessions. Read it at the start of every session and update it at the
end of every task group: tick the box, then rewrite "Next action" and "Open issues". Never put
secret values here.

Last updated: 10 Dec 2026

## Stages

| Stage | Name | State |
|---|---|---|
| 0 | Foundations | In progress: plan approved 27 Nov 2026 |
| 1 | Identity, onboarding, college pack, public landing | Plan written 10 Dec 2026 (Owner review pending); TG1 to TG3 built, the rest wait on Stage 0 |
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
- [ ] TG3 `chore/stage0-claude-hooks`: hooks, permissions, quiet output, map check
- [ ] TG4 `chore/stage0-claude-agents`: rules, reviewer, skills
- [ ] TG5 `docs/stage0-adrs`: ADRs 0001 to 0023
- [ ] TG6 `feat/stage0-core`: Clock and IDs
- [ ] TG7 `feat/stage0-ui-tokens`: tokens and contrast
- [ ] TG8 `feat/stage0-ui-motion`: motion registry and Storybook
- [ ] TG9 `feat/stage0-db`: Supabase base schema
- [ ] TG10 `feat/stage0-web-skeleton`: Next.js app and placeholder routes
- [ ] TG11 `feat/stage0-web-security`: env validation, headers, proxy
- [ ] TG12 `feat/stage0-web-routes`: health, internal guards, logger, errors
- [ ] TG13 `ci/stage0-gates`: remaining required gates
- [ ] TG14 `feat/stage0-services`: Vercel, Sentry, preview checks
- [ ] TG15 `ci/stage0-nightly`: nightly runs, Dependabot, final protection
- [ ] TG16 `ops/stage0-backup`: keep-alive, backup, restore drill
- [ ] TG17 `docs/stage0-docs`: CLAUDE.md, README, CONTRIBUTING, architecture, traceability
- [ ] TG18 `docs/stage0-security`: threat model v1 and runbooks
- [ ] TG19 `docs/stage0-close`: evidence, LSP, UAT

## Stage 1 task groups

The plan is in [stage-01-plan.md](stage-01-plan.md). It was written while Stage 0 is still open,
at the Owner's request to build every stage in parallel; each task group names the Stage 0 PRs it
needs.

- [ ] TG1 `docs/stage1-plan`: save the plan and status (built, in review)
- [ ] TG2 `feat/stage1-core-rules`: onboarding, short-name, password and display-name rules (built, in review)
- [ ] TG3 `feat/stage1-seed`: seed SQL from the CSVs (built, in review)
- [ ] TG4 `feat/stage1-academics-db`: college pack tables, RLS and the profile links
- [ ] TG5 `feat/stage1-sync-db`: synced tables and the sync RPCs
- [ ] TG6 `feat/stage1-sync-engine`: the offline engine for subjects and preferences
- [ ] TG7 `feat/stage1-auth-server`: sign-up, sign-in and recovery on the server
- [ ] TG8 `feat/stage1-auth-screens`: the auth pages and `/welcome`
- [ ] TG9 `feat/stage1-ui-kit`: the components Stage 1 uses
- [ ] TG10 `feat/stage1-app-shell`: the app shell and placeholder tabs
- [ ] TG11 `feat/stage1-onboarding`: the four onboarding steps
- [ ] TG12 `feat/stage1-settings`: appearance, academics and account
- [ ] TG13 `feat/stage1-public-site`: landing, public pages and the SEO set
- [ ] TG14 `docs/stage1-legal`: privacy policy and terms templates
- [ ] TG15 `ci/stage1-release`: journeys, Lighthouse and the Release workflow
- [ ] TG16 `docs/stage1-close`: evidence, traceability, threat model, release

## Next action

Start TG3 (Claude hooks, permissions, quiet output, map check). Waiting on the Owner: the
go-ahead for interim branch protection on `main` (PRs only, linear history, `ci` required).

## Owner steps coming up

- TG9: put `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_URL` in the GitHub `staging` environment, then
  run `supabase login` and `supabase link` once in your own terminal.
- TG14: Vercel import and settings, environment variables, the protection bypass secret, Supabase
  Auth redirect URLs, the Turnstile widget, the Google OAuth origin, the UptimeRobot sign-up.
- TG16: the age key pair, the private `attendo-backups` repo and its secrets, the restore drill.
- TG19: install the TypeScript language server, then run the UAT.

## Open issues

- Stage 1 merge notes: Stage 0 TG6 and the Stage 3 PR also create `packages/core` (merge as a
  union; Stage 3 switches to Stage 1's `onboarding/subjects.ts`). Stage 0 TG9's
  `supabase/config.toml` needs `[db.seed] sql_paths = ["./seed/*.sql"]`.

- The 4.5 boundaries rule is proven on relative imports only. When TG6 and TG7 add the first
  packages, check that `@attendo/*` workspace imports are classified the same way (add fixtures
  if not).
