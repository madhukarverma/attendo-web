# 1. Current work and exact next steps

Snapshot taken 14 Dec 2026, about 3:30 PM IST. Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md).
`docs/stages/STATUS.md` stays the source of truth for progress; this page says where the move
left things.

## The build is paused

The Owner paused all work on 13 Dec 2026 at about 3:48 PM IST ("hold on to all process for a
while now"). Do not resume building until the Owner says so in their own words. When they do,
start at "Exact next task" below.

## Git state

| Branch | Commit | What it holds |
|---|---|---|
| `main` | `d3387c0` | Everything merged, up to Stage 1 TG13 part 1 (PR #55, merged 13 Dec about 11:39 AM IST). Protected: 6 required checks, linear history, admins included (not enforced while the repository is private on the free plan; see [03-github.md](03-github.md)). PRs land as squash merges. |
| `wip/account-migration` | `58768c5` | One commit on top of `main`: Stage 1 TG13 part 2 (Help, About, error-code pages; 31 files). Built and checked locally on 13 Dec, never reviewed, no PR. The only unfinished code. |
| `claude/project-thread-sesa4x` | PR #57 | The handoff docs (this folder, `MIGRATION_HANDOFF.md`, the `CLAUDE.md` pointer). Docs only. |
| `claude/project-thread-oqrl2a` | `d3387c0` | The old build thread's working branch, reset to `main` after each merge. Nothing on it. A new session can work on its own branch instead. |

Uncommitted changes: none. Before the move, TG13 part 2 existed only as a patch file in the old
account's project files; it is now the commit on `wip/account-migration`, so nothing lives
outside git.

## What is done

- Stage 0 (Foundations): TG1 to TG19 merged. The TG19 box stays open until the Owner does the
  restore drill, installs the TypeScript language server and runs UAT (list at the end of
  `docs/stages/stage-00-evidence.md`). On the Owner's "accepted", tick TG19 and mark Stage 0 done
  in STATUS.md.
- Stage 1 (identity, onboarding, college pack, public landing): TG1 to TG12 merged, TG13 part 1
  merged. Live on production: the landing page, 404 and 500, the SEO files, the auth pages, the app
  shell, onboarding and settings (behind sign-in).
- Stages 2 to 8: plans and pure core rules were written early, in parallel, as open PRs. They were
  never merged and predate the Stage 0 scaffold, so each needs a rebase and a merge pass before
  use (see "Open PRs").
- Stages 9 and 10: no plan yet.

## Exact next task (when the Owner resumes)

1. Set up the toolchain: Node 26 and pnpm 10.34.9 (`.npmrc` is engine-strict), then
   `pnpm install --frozen-lockfile`. In a cloud container that ships Node 22, download Node 26 from
   nodejs.org into a temp folder and put it first on `PATH`; the gitleaks pre-commit hook needs
   gitleaks 8.30.1 on `PATH`.
2. Check out `wip/account-migration` (or branch from `main` and cherry-pick `58768c5`). Rerun the
   gates: `pnpm lint`, `pnpm typecheck`, `pnpm knip`, `pnpm test`, `pnpm check:map`,
   `pnpm check:traceability`, then the build-based checks (`node scripts/check-bundle-budgets.mjs`,
   `node scripts/check-public-env-leak.mjs`, `pnpm --filter @attendo/web test:smoke`). On 13 Dec
   all of these passed, plus the public and smoke e2e on chromium and pixel-7, and Lighthouse 100 in
   all four categories on `/help` and `/about`.
3. Open the PR to `main` titled
   `feat(public-site): help, about and the error-code pages (tg13 part 2)`. The body needs a
   `## Requirement IDs` heading; the changeset is already in the commit.
4. Run the `reviewer` subagent on the diff, fix every Blocking finding, wait for the six required
   checks, then squash-merge (the Owner's standing approval: see
   [10-decisions.md](10-decisions.md)).
5. STATUS.md in that commit already ticks TG13 and points to TG14; check it with the `handoff`
   skill after the merge.
6. Tell the Owner that `/help` and `/about` are live, with the production link (a standing ask).
7. Then TG14 (`docs/stage1-legal`: privacy and terms templates in `docs/legal/`), TG15
   (`ci/stage1-release`: journeys, Lighthouse on `/app`, screenshot baselines, the Release
   workflow), TG16 (`docs/stage1-close`: evidence, traceability, threat model, release). Plan:
   `docs/stages/stage-01-plan.md`.

What TG13 part 2 built: `help-content.ts` (topics read from the imported `en.json`, because
next-intl's `t.raw` only takes leaf keys), the `HelpCenter` client search, FAQPage JSON-LD,
`/llms-full.txt`, the About page, `/help/errors/[code]` (static params from `ERROR_CODES`,
`dynamicParams` false) and `noindex` on `/offline`. A root `global-error.tsx` was skipped on
purpose (the plan records why). Per-code help pages with real text and `docs/error-codes.md` are
TG16.

## Open PRs (14 Dec 2026)

| PR | Branch | What | State |
|---|---|---|---|
| #56 | `dependabot/github_actions/actions-321546ba53` | setup-node 7.1.0 to 7.2.0 | Dependabot; merge once green (titles must be lowercase) |
| #5 | `docs/stage7-plan` | Stage 7 plan | Early parallel work |
| #6, #9 | `feat/stage7-core-grades`, `feat/stage7-core-insights` | Stage 7 grades and insights rules; #9 is stacked on #6 | Early parallel work |
| #11 | `claude/project-thread-b1uktr` | Stage 6 plan and core rules | Early parallel work |
| #12 | `claude/project-thread-qzob9k` | Stage 2 plan and core rules | Early parallel work |
| #13 | `claude/project-thread-a13ati` | Stage 3 plan and core rules | Early parallel work |
| #15 | `claude/project-thread-4xuaqq` | Stage 4 plan and core rules; stacked on #13 | Merge #13 first, then retarget |
| #18 | `claude/project-thread-8c2gvu` | Stage 8 plan and core rules | Early parallel work |

Stage 5 has a branch with its plan and notification rules (`claude/project-thread-2fviyd`) but no
PR. Overlaps to fix in that merge pass: each early PR adds its own `packages/core` scaffold (the
merged Stage 0 one wins); Stage 2's `src/dates/local.ts` and Stage 3's `src/dates/iso-date.ts` and
`zoned.ts` do the same job (keep one); Stage 1's `onboarding/subjects.ts` wins over Stage 3's
`academics/course-choices.ts` (ONB-F-003, decided 10 Dec). Older stray branches
(`claude/project-thread-7umy9z`, `claude/project-thread-s5a9os`, `chore/stage0-*`, `feat/stage0-*`,
`docs/stage0-adrs`) hold superseded early work.

## Open bugs and known gaps

The full list is "Open issues" in `docs/stages/STATUS.md`. The ones that bite first:

- Staging has no migrations. `db-staging.yml` skips because the GitHub `staging` environment has no
  `SUPABASE_DB_URL` (Owner step). So a PR preview, which talks to staging, can't sign up or
  onboard. Previews also need their host in staging Auth's redirect allow-list and in the
  Turnstile widget's hostnames.
- The required check `preview (headers and Lighthouse)` has failed on every run since PR #55
  merged (13 Dec, 11:40 AM IST), including docs-only PR #57: on a preview's `/`, Lighthouse
  best practices scores 0.92 and SEO 0.88 against `lighthouserc.cjs`'s 1.0. Read the full report in
  the failing run before merging anything (PR #55 itself passed, so look at what changed on the
  preview after it: the toolbar header, `is-crawlable`, console errors).
- Production has no migrations either, so production's `/api/health` answers `db: "down"`.
  Expected until Stage 1's first release.
- SEC-S-017: Vercel's CDN adds `access-control-allow-origin: *` to the prerendered `/`. Fix before
  Stage 1 goes live (make `scripts/check-headers.mjs` fail on it, then override).
- Budget: `/sign-up` 149.1 KB and `/onboarding` 149.8 KB of the 150 KB public budget. Anything new
  on those pages needs a trim first.
- A subject the server refuses during onboarding stays queued after it is unticked (SYNC-203, then
  SYNC-204). The sync package needs a way to drop a never-applied queued change.
- Seed stale-row cleanup (D5) is deferred; `purge_sync_applied_ops` is not wired to a job; settle
  predictable UUID v5 squatting before Stage 2's `attendance_marks`.
- Open Owner question: in `seed/nitt_mca_curriculum.csv`, CA707 unit II has a topic starting with a
  stray hyphen. Fix the CSV or keep it (then `pnpm seed:generate`).
- GitHub shows 7 Dependabot alerts on `main` (6 moderate, 1 low, 14 Dec), in dev tools only; the
  fixed majors are outside what their parents allow. `pnpm audit --audit-level=high` and OSV stay
  green.
