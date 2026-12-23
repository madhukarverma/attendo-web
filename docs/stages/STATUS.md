# Status

The handoff note between sessions. Read it at the start of every session and update it at the
end of every task group: tick the box, then rewrite "Next action" and "Open issues". Never put
secret values here.

Last updated: 23 Dec 2026

## Stages

| Stage | Name | State |
|---|---|---|
| 0 | Foundations | Awaiting the Owner's UAT: TG1 to TG19 merged; the drill, the LSP step and UAT are yours |
| 1 | Identity, onboarding, college pack, public landing | Awaiting the Owner's UAT: TG1 to TG16 merged (plan, core rules, seed data, college pack tables, sync tables and RPCs, offline engine, auth server actions, auth screens, UI kit, app shell, onboarding, settings, public site, legal templates, release CI, the close); SEC-S-017 fixed; 0.1.0 versioned (#69); the UAT on staging went to the Owner on 23 Dec 2026 |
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
- [x] TG15 `ci/stage0-nightly`: nightly runs, Dependabot, final protection (protection turned on
  12 Dec 2026 in the Owner's browser)
- [x] TG16 `ops/stage0-backup`: keep-alive, backup, restore drill (keep-alive green on its PR;
  still pending: the first backup run, its artifact visible only to the Owner, and the drill, which
  wait on the Owner's age key and `attendo-backups`; TG19 records them)
- [x] TG17 `docs/stage0-docs`: CLAUDE.md, README, CONTRIBUTING, architecture, traceability
  (`pnpm check:traceability` in CI; CLAUDE.md held under 100 lines by `pnpm check:map`)
- [x] TG18 `docs/stage0-security`: threat model v1 and runbooks (`docs/security/threat-model.md`;
  `docs/runbooks/{incident,data-breach,rotate-secrets,free-tier,supabase-paused}.md`)
- [ ] TG19 `docs/stage0-close`: evidence, LSP, UAT (the evidence is recorded: exit gates, CI
  links, pgTAP and contrast output, the header check and a securityheaders.com scan, a preview
  screenshot, the build-log review; still open: the drill timings, the LSP step and UAT, all
  yours)

## Stage 1 task groups

The plan is in [stage-01-plan.md](stage-01-plan.md). It was written on 10 Dec 2026 while Stage 0
was open; on 12 Dec 2026 you asked to keep building, so Stage 1 started before your Stage 0
acceptance. TG1 and TG2 arrive together in one PR; each later task group gets its own.

- [x] TG1 `docs/stage1-plan`: save the plan and status
- [x] TG2 `feat/stage1-core-rules`: onboarding, short-name, password and display-name rules
- [x] TG3 `feat/stage1-seed`: seed SQL from the CSVs (you chose two marked Semgrep exceptions on
  12 Dec 2026; landed after TG4 with the seed steps TG4 left out; the D5 cleanup is deferred)
- [x] TG4 `feat/stage1-academics-db`: college pack tables, RLS and the profile links
- [x] TG5 `feat/stage1-sync-db`: synced tables and the sync RPCs
- [x] TG6 `feat/stage1-sync-engine`: the offline engine for subjects and preferences
- [x] TG7 `feat/stage1-auth-server`: sign-up, sign-in and recovery on the server
- [x] TG8 `feat/stage1-auth-screens`: the auth pages and `/welcome`
- [x] TG9 `feat/stage1-ui-kit`: the components Stage 1 uses (built before TG8, which needs them)
- [x] TG10 `feat/stage1-app-shell`: the app shell and placeholder tabs
- [x] TG11 `feat/stage1-onboarding`: the four onboarding steps
- [x] TG12 `feat/stage1-settings`: appearance, academics and account
- [x] TG13 `feat/stage1-public-site`: landing, public pages and the SEO set
- [x] TG14 `docs/stage1-legal`: privacy policy and terms templates
- [x] TG15 `ci/stage1-release`: journeys, Lighthouse and the Release workflow
- [ ] TG16 `docs/stage1-close`: evidence, traceability, threat model, release (its pull requests
  are merged and #69 versioned 0.1.0; ticked after the UAT and the release, as Stage 0's TG19
  waits for its UAT)

## Next action

Waiting on the Owner: two set-up steps (a secret paste for staging's bot check, a second Google
test account), the Stage 1 UAT on https://attendo-staging.vercel.app (all in the list at the end
of [stage-01-evidence.md](stage-01-evidence.md)), then the Release workflow for 0.1.0
(Actions › Release › Run workflow, "dry run" unticked). Meanwhile: make `/app` pass the nightly
Lighthouse check every night (it runs before each release), finish Supabase Auth's TG7 settings
for production, then the Dependabot pull requests; Stage 2 starts when the Owner says so (17 Dec
2026).

## How things work now

What earlier task groups left in place, newest first; read it before changing any of it.

Since Stage 1 TG16 `/changelog` shows `apps/web/CHANGELOG.md` as `changeset version` writes it
(`public-site/changelog.ts`, with the legal pages' Markdown subset and line rules: anything else
fails the build), and each `/help/errors/<CODE>` page says what happened and what to do
(`publicSite.helpError.codes` in en.json), which `errors.test.ts` keeps equal to
`docs/error-codes.md`. Since 18 Dec 2026 staging's database has the migrations and the college
pack (`db-staging.yml`). Since 23 Dec 2026 staging has a stable address,
https://attendo-staging.vercel.app: a Vercel domain bound to `main`'s previews (the generated
`-git-main-` alias has answered 404 since the production switch). Staging has a Turnstile widget
of its own, "Attendo staging" (its sitekey on `main`'s builds, its secret as Preview's
`TURNSTILE_SECRET_KEY`), so it takes sign-ups. That secret also keys staging's rate-limit
hashes, so no deployed environment may use Cloudflare's test secret (ADR-0033). Staging's
Supabase Site URL is that address, and its redirect list allows it and every preview. pnpm
`overrides` (ADR-0021) keep Storybook's builder off two high `domutils` advisories (#73). Since
the SEC-S-017 fix, every route but the calendar feed names the site's own origin in
`Access-Control-Allow-Origin` (`next.config.ts`), over the `*` Vercel's CDN would add, and the
preview check fails on `*`. Since TG15 the Release workflow (`release.yml`,
`scripts/release.mjs`, CONTRIBUTING.md) releases what a merged
`chore(release): X.Y.Z` PR versioned (ADR-0031), after running `nightly.yml` on the commit; a dry
run, the default, changes nothing, and a real one ends with the read-only public-page checks (tagged
`@production`) against production. The journeys sign in to a local Supabase stack with the 14.3 test
users (`.github/actions/local-supabase`), the nightly Lighthouse job measures `/app` as one of them
(`scripts/lighthouse-signed-in.mjs`), and the story checks compare screenshots in Playwright's
container image. Since TG14 `/privacy` and `/terms` show `docs/legal/privacy.md` and `terms.md`
(`public-site/legal-document.ts` reads their small Markdown subset when the page is built, and
anything else fails the build) under the date of `TERMS_VERSION`, which a test keeps equal to the
newest heading of `docs/legal/CHANGELOG.md`: a change to either document adds a heading there and
the same date in `apps/web/src/lib/legal.ts`. TG13 built `apps/web/src/features/public-site/`: the
landing page, the public header and footer, the 404 and 500, the SEO set (`publicPageMetadata`,
`JsonLd`, `sitemap.ts`, `robots.ts`, `manifest.ts`, `/llms.txt`, `lib/site-url.ts`), `/help`
(questions by topic from `publicSite.help.topics` in en.json, a search box, FAQPage JSON-LD, the
error codes), `/llms-full.txt`, `/about` (its story section waits for the Owner's copy) and a page
per error code in use (`/help/errors/<CODE>`, built from en.json's `errors`; TG16 adds what to do);
icons and share images come from `scripts/brand-images.mjs` (rerun it when a public page's title or
description changes). Since TG12 `/app/settings` (`apps/web/src/features/settings/`) has Academics,
Appearance and Account. Academics (`apps/web/src/features/academics/`, ONB-F-006) changes the
college, programme and semester with the onboarding steps (exported by `onboarding/index.ts`, with
their own save and labels), offers step 3's choices for a semester with no subjects, and adds,
edits, archives and restores the semester's subjects on the device (`subject-store.ts`, `watchRows`
in `packages/sync`); a screen's device write goes through `apps/web/src/lib/sync/device-write.ts`. A
theme or motion choice applies at once through a localStorage copy (`apps/web/src/lib/appearance/`)
that a nonce'd pre-paint script puts on `<html>` before the first paint, and is saved to
`user_preferences` through the sync engine; the copy follows the row (`watchRow` in
`packages/sync`). Reduced motion shows None unless Apple was picked on that device. Sign-out (4.4.9)
pushes first, warns with SYNC-205, stops sync in every tab, deletes the device database, then the
server ends the session and `/sign-in` loads afresh. A new section joins `READY_SECTIONS` in
`settings/sections.ts` and the `[section]` page. Since TG11 `/onboarding` is real
(`apps/web/src/features/onboarding/`): the step comes from what is saved (D4), steps 1 and 2 call
`set_academic_context`, step 3 saves subjects through the sync engine (`subject-store.ts`) and waits
for the push, and the finish calls `complete_onboarding` and opens `/app?welcome=1`
(`welcomePath()`), Home's one-time welcome card. Step 4 says class groups come later (Stage 4).
Since TG10 every page under `/app` sits in the shell (`apps/web/src/app/app/_components/`): the 9.6
navigation, the header with the sync chip, a 9.12 placeholder per tab, and a 120 ms fade between
tabs (MOT-U-002). `SyncProvider` (`apps/web/src/lib/sync/`) gives pages a TanStack Query client and
runs the sync engine in one tab at a time under a Web Lock; the other tabs follow its chip over a
BroadcastChannel. The shell's first load is 162.7 KB of its 220 KB. Since TG8 the six auth screens
are real (`apps/web/src/features/auth/components/`): each form checks its schema (`zod/mini`, loaded
after the page) and calls its server action; Turnstile loads only on sign-up and "Forgot password";
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` is required; component tests run in jsdom (ADR-0030);
`apps/web/package.json` declares `"sideEffects": ["*.css"]` so each page ships only its own code;
the auth pages count against the 150 KB public budget (`/sign-up` is at 149.6 KB). Since TG9
`packages/ui` has the 12 components (`@attendo/ui/components/<name>`, styles in
`@attendo/ui/components.css`, already imported by the app), `resolveTheme`/`watchTheme` (SET-F-010)
and `MotionRoot`; `pnpm --filter @attendo/ui test:stories` runs the story checks on a built
Storybook. Since TG7 `apps/web/src/features/auth` has the eight auth server actions (sign up, sign
in, forgot and reset password, resend verification, record consent, sign out, sign out everywhere)
and `/auth/callback`; Turnstile, the Upstash limits and the Pwned Passwords check run on the server,
and `UPSTASH_*` and `TURNSTILE_SECRET_KEY` are required. Since TG6 `packages/sync` is the offline
engine for subjects and preferences (Dexie, outbox, push, pull, chip, sign-out); the app wires it in
TG10 with `createRpcTransport` on its Supabase client. Since TG5 the database has `subjects`,
`user_preferences` and `sync_applied_ops`, and the RPCs `sync_push`, `sync_pull`,
`complete_onboarding` and `purge_sync_applied_ops`; rows travel as JSON keyed by column name. Since
TG3, `db reset` loads the NIT Trichy pack from `supabase/seed/`, CI applies it a second time, and
`db-staging.yml` applies it after staging's migrations. Stage 0 still waits for you: the restore
drill (after the age key, `attendo-backups` and staging's migrations), the language server, and UAT
(the list at the end of `stage-00-evidence.md`). On "accepted", tick TG19 and mark Stage 0 done
here. At the end of every later stage, add that stage's modules to `docs/security/threat-model.md`
and a line to its review log (SEC-S-030). Since TG17 each new requirement ID gets a row in
`docs/traceability.md` (CI fails on an ID a test names without a row). Since TG13 the required
checks are `ci`, `security`, `db`, `web (build and smoke)` and `pr (title, IDs, changeset)`, plus
the preview check below. Since TG16 `preview.yml` reports `preview (headers and Lighthouse)` as a
commit status on each PR's head commit, started by Vercel's `repository_dispatch` event; since 12
Dec 2026 it is one of `main`'s six required checks. If a preview's run fails before it reaches the
page, rerun it by hand: Actions › Preview › Run workflow on `main`, with the PR branch's preview
address and the head commit. Since TG15 `nightly.yml` runs the full Playwright set on four browsers,
Lighthouse and the audits at 02:00 IST. Since TG16 `keep-alive.yml` queries both Supabase databases
every 3 days. Locally: the app with `pnpm dev` (http://localhost:3000), Storybook with `pnpm
storybook` (http://localhost:6006), the database with `pnpm exec supabase start` (see
supabase/CLAUDE.md). Vercel builds from the root `vercel.json`: `main` is staging, and
attendo-web-lovat.vercel.app serves the `production` branch, which only a release moves (since 17
Dec 2026).

## Owner steps coming up

- Before the UAT (asked 23 Dec 2026): copy the "Attendo staging" widget's secret (Cloudflare ›
  Turnstile › Attendo staging › View Turnstile Keys) into Vercel's Preview `TURNSTILE_SECRET_KEY`
  (Settings › Environment Variables › Edit), and in Google Cloud, signed in as the Attendo Gmail,
  add your other Google account under Google Auth Platform › Audience › Test users. Claude then
  redeploys staging.
- Stage 1 UAT on staging, https://attendo-staging.vercel.app (sent 23 Dec 2026): the list at the
  end of [stage-01-evidence.md](stage-01-evidence.md); then say "accepted" and run the Release
  workflow for 0.1.0.
- TG7, Supabase Auth in both projects: done are custom SMTP with the Gmail app password (17 Dec
  2026; production sends up to 100 emails an hour), confirm email, OTP and link expiry of 3600
  seconds, refresh-token rotation and the Google provider. Claude sets the rest in your browser
  before release 0.1.0 (no secret needed): "Secure password change", higher per-IP limits for
  sign-ups, sign-ins and token refreshes (every server action reaches Supabase from Vercel's
  addresses; Upstash keeps the per-student limits), production's redirect list as
  `https://attendo-web-lovat.vercel.app/**` alone (spec 15.4 allows only `SITE_URL`, so
  `http://localhost:3000/**` goes), and confirm-signup and reset-password templates that
  link to `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup` (`type=recovery`
  for the reset), so a link opened in another browser still works.
- TG14: the Vercel import, the Turnstile widget and every Vercel environment variable are done
  (11 Dec 2026: Supabase `attendo-prod` for Production, `attendo-staging` for Preview and
  Development, Turnstile, Upstash, `NEXT_PUBLIC_SENTRY_DSN`), and so are the Supabase Auth URLs in
  both projects.
  - Done 12 Dec 2026 in your browser: the Vercel "Protection Bypass for Automation" secret, saved
    as the GitHub secret `VERCEL_AUTOMATION_BYPASS_SECRET`; the `preview` check passes on a real
    preview. Since TG16 it reports to the PR's commit, so it becomes a required check after TG17
    (see Next action).
  - The Google OAuth origin, the UptimeRobot sign-up.
  - Together, on the first preview that builds: read its build log for leaked values (SEC-S-027).
  - Never authorise a preview for a fork's pull request in Vercel: the `preview` workflow sends
    the bypass secret to the preview, and a fork's code could read it from the request.
  - When you're back: ADR-0027 (Sentry in the browser loads lazily, without browser traces) was
    accepted under your "decide without me" instruction; say if you want browser traces back.
- Release 0.1.0: scan `/` and `/sign-in` on securityheaders.com on its production deploy (D6;
  done once on 12 Dec 2026 on the placeholder: A and A+). Since 17 Dec 2026 Vercel's Production
  Branch is `production` (spec 15.4), made at the commit production ran then (4c1228c): a merge
  to `main` builds a preview, and only the Release workflow moves production.
- Done 17 Dec 2026 (TG14, 19.3, D8): you approved `docs/legal/privacy.md` and `terms.md` as
  written, with the choices in them (they call you only "its owner"; until Stage 8 a request by
  email gets its account deleted by hand, never a copy made by staff, DATA-F-004; Gmail keeps a
  copy of each email Attendo sends), and named the Attendo Gmail as the grievance contact.
- TG16 (`docs/runbooks/restore.md`): install age 1.4.0, run `age-keygen` on your own computer and
  keep the private key on your USB drive; then the private `attendo-backups` repo with the variable
  `BACKUP_AGE_PUBLIC_KEY`, the secrets `PROD_SUPABASE_DB_URL` and `STAGING_SUPABASE_DB_URL`
  (session pooler addresses) and the caller workflow from the runbook; then the drill together.
- TG19: install the TypeScript language server, then run the UAT.

## Open issues

- Stage 1 TG11, TG12: `/sign-up` is at 149.1 KB and `/onboarding` at 149.8 KB of the 150 KB
  public budget, after the public pages' icons became bold-only
  (`packages/ui/src/components/icons.tsx`). Since TG12 Settings › Academics shares the onboarding
  steps, so Turbopack splits them into a chunk of their own (0.9 KB more for `/onboarding`).
  Anything more on those pages, or on every page's shared code, needs trimming first (or the
  Owner's call on the budget, ADR-0026). Loading views use CSS delays, not JavaScript.
- Stage 1 TG11: if the server refuses a subject saved in onboarding (a term or course the
  student's programme no longer has), the refused save stays queued after the student unticks it,
  so step 3 keeps showing SYNC-203, then SYNC-204. The sync package has no way yet to drop a
  queued change the server never had; add one (and use it there) before more than one programme
  opens. Subjects saved for a semester the student then left by going Back stay on the device and
  sync as subjects of that term.
- Stage 1 TG14: the legal templates describe the whole product as specified, each part "when
  you use it". Export and account deletion in Settings arrive in Stage 8, so until then the policy
  asks students to write to the grievance contact, and an account is deleted by hand (Supabase ›
  Authentication › Users › Delete user: every personal row cascades), after checking the request
  came from its email address; update both documents (and `TERMS_VERSION`) when Stage 8 ships
  them. The policy names Vercel Web Analytics as the only analytics allowed,
  though none is added yet (PERF-N-015).
- Stage 1 TG13: the footer's Status link waits for the UptimeRobot status page (an Owner step,
  `docs/ACCOUNTS_SETUP.md` 9). The landing page shows the mascots where 10.1 wants real
  screenshots; they are taken at the end of Stage 2 and swapped in (18). On previews Lighthouse
  skips "is crawlable" (Vercel marks previews noindex); production's `/` should be checked once
  Stage 1 is live. The preview check has Vercel keep the bypass in a cookie, which Lighthouse's
  own robots.txt fetch needs, and Vercel's toolbar is Off for pre-production deployments (17 Dec
  2026): it ignores `x-vercel-skip-toolbar` on pre-rendered pages, and the CSP blocks its script
  there. When the preview check fails, its log names the audits
  (`scripts/lighthouse-failures.mjs`). `/about`'s story section says the story is coming until the
  Owner supplies it (19.3). `/help`'s answers describe the whole app (8.x), so some name features
  of later stages: check them against what is live before each release. A root
  `global-error.tsx` waits for Stage 10's polish (it renders outside every layout, so its words
  would mean shipping en.json to the browser); until then an error in the root layout shows
  Next's own page.
- Stage 1 TG12: Settings › Academics adds a subject by hand (name, code, type); "Add from my
  programme's courses" (course-linked, with hours and credits) comes with the subject sheet in
  Stage 2 (8.4). Changing the semester keeps each semester's subjects (nothing is archived);
  archiving the old term's subjects is ACAD-F-002's move (Stage 3). "Academics changes reach the
  server" is proved by TG15's `journey-academics.spec.ts` (a seeded student, the local Supabase,
  a second browser reading back). When the server has subjects
  the device hasn't pulled yet, the list waits for the pull with no end of its own (the header
  chip says offline or error, and the note after 10 seconds says to check the connection).
- Stage 1 TG8: Google's sign-in screen for the "Attendo Supabase" client is still in Testing, so
  only its test users (the Owner's accounts) can continue with Google until its Branding page is
  finished and the app is published (`docs/handoff/12-dashboard-gaps.md`, Google Cloud). Publish
  it once release 0.1.0 has put `/privacy` and `/terms` on production, before students sign up;
  it needs the Attendo Gmail signed in to the Owner's Chrome.
- ADR-0033's rule that no deployed environment uses Cloudflare's test secret isn't enforced yet:
  `env-schema.ts` takes any text for `TURNSTILE_SECRET_KEY`. Once staging's own secret is in
  place, a start-up check refuses Cloudflare's published test secrets when `VERCEL_ENV` is
  `preview` or `production`.
- Stage 1 TG7 (AUTH-109): only email sign-in checks `suspended_until`; a suspended student who
  signs in with Google gets in. Close the gap with suspension itself (CON-F-002, CON-F-004, Stage
  4): the Google callback checks the same column before it lands.
- Stage 1 UAT: a fix found in the UAT, before release 0.1.0, adds no changeset (its PR says "No
  changeset: part of the unreleased 0.1.0") and edits the 0.1.0 notes in `apps/web/CHANGELOG.md`
  by hand; a changeset would make `scripts/release.mjs version` refuse to release 0.1.0.
- Stage 1 (14.1 Visual): since TG15 the story checks compare every story in both themes with a
  baseline made in Playwright's container image (`packages/ui/e2e/__screenshots__/`), in CI too;
  a look changed on purpose remakes its baselines (`packages/ui/CLAUDE.md`), so the pull request
  shows the image diffs. Upgrading `@playwright/test` means upgrading that image with it.
- Quiet output: every `vitest.config` imports `vitestReporters` and every `playwright.config`
  `playwrightReporter` from `@attendo/config/reporters` (apps/web does since TG10).
- Since TG15 every `/app` page runs under axe in both themes as a seeded student, and so do
  `/welcome` (student6 has no consent yet) and `/onboarding` (journey 1); `/console` waits for
  staff with MFA (Stage 4). The journeys need the local Supabase with the test users
  (`.github/actions/local-supabase`, `pnpm seed:test-users`; how to run them locally is in
  `apps/web/CLAUDE.md`).
- The console needs a platform role and an `aal2` session (SEC-S-005), so no one can open it
  until MFA enrolment exists (Stage 4).
- Stage 1 (AUTH-F-005): since TG7 every Supabase client sets the cookie options (30 days, Lax,
  `Secure` off localhost). You chose on 12 Dec 2026 to keep them readable by the browser client
  (ADR-0029), so TG10 wires sync through the browser client as planned.
  Still to do: turn on asymmetric JWT keys so `getClaims` verifies locally instead of calling
  Supabase on every private page.
- Since TG13 the `security` job runs OSV-Scanner online in CI. The cloud sessions can't reach
  api.osv.dev; there, `osv-scanner scan source -L pnpm-lock.yaml --offline-vulnerabilities
  --download-offline-databases` works (the database comes from storage.googleapis.com). Since #73
  (23 Dec 2026) it finds 3 advisories below high (minimatch, in Storybook's and ESLint's tools
  only), none blocking.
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
  the console's System page (Stage 9). TG16's keep-alive calls
  production's `/api/health` and each database's `health()`.
- SEC-S-010: no user-facing route handler changes state yet. The first one (Stage 1) adds the
  shared check: `POST` with JSON only and `Origin` equal to `SITE_URL`.
- Since TG14 the `preview` workflow sends the bypass secret as a header on every request the page
  makes, to any host (Chrome's extra headers can't be limited to one). The public pages request
  only their own origin today, and `lighthouserc.cjs` blocks Sentry's hosts, which only get
  traffic on an error. When `/sign-in` loads Turnstile (Stage 1), the header would reach
  Cloudflare too: switch to Vercel's bypass cookie or block that host then.
- Since TG15 the nightly Lighthouse job measures `/app` as a seeded student (90 or more,
  PERF-N-002) on its own local stack, beside `/` and `/sign-in`; the preview check can't, because
  staging (tables since 18 Dec 2026) has no test users. Of the five nightly runs from 19 to 23
  Dec 2026 (IST), `/app` failed that check on 21 and 23 Dec, on Total Blocking Time (a median of
  0.84).
  Building it showed the shell's tab fade (MOT-U-002) also ran on the first page of a visit and
  held back its largest paint (82 to 88); it now follows a tab switch only (93 to 97 locally).
- Since TG15 the page checks fail on console warnings too (PUB-N-012), except WebKit's notice
  that the pages aren't cross-origin isolated: SEC-S-028's opener policy without an embedder
  policy, which Turnstile's frame rules out (ADR-0032). The WebKit runs see it after a second
  page load in a tab.
- Browser Sentry has no performance traces and misses errors from before it loads (ADR-0027).
  Releases upload no source maps yet, so its browser stack frames are minified (ADR-0031); the
  upload, with the Sentry token it needs in Vercel's Production environment (an Owner paste),
  comes at the latest in Stage 10.
- The guard hook is a guardrail, not a security boundary: it allows anything it can't parse, such
  as a file read inside `$(...)` in double quotes or a script run with `node -e`.
- Since 11 Dec 2026 production's `/api/health` answers `db: "down"`: `attendo-prod` has no
  migrations yet, so the `public.health` RPC is missing. Expected until the first release applies
  the migrations to production (spec 15.4); staging has had them since 18 Dec 2026, from
  `db-staging.yml` on each merge.
- Dependabot security updates (on since 12 Dec 2026) can't fix the 3 advisories left in minimatch
  (2 moderate, 1 low): the fixed majors are outside what their parents (dev tools) allow, so those
  runs end in "update not possible". `pnpm audit --audit-level=high` and OSV stay green.
- Since Stage 1 TG4, `profiles.display_name` written straight through the API (the column grant
  of Stage 0) skips the control-character rule that `record_consent` and the core rule apply. Add
  the check in a later migration once `handle_new_user` cleans metadata names the same way, so a
  sign-up never loses its profile. Pack topic items and grading entries have no per-item length
  limit yet (Stage 9).
- `purge_sync_applied_ops()` (PRV-P-007) exists and is tested, but nothing calls it yet: the
  daily job is a placeholder and the app has no service-role client or
  `SUPABASE_SERVICE_ROLE_KEY` in Vercel. Wire it into `/api/internal/daily` when the internal jobs
  get the service role (by Stage 5, which needs `CRON_SECRET` too); until then the op log grows by
  one small row per synced change.
- The 6.6 preference shapes (`notification_prefs`, `focus_settings`, `home_layout`) are checked
  in SQL only as JSON objects of at most 2,000 bytes (Stage 1 TG5). The stages that edit them
  (5, 6 and 2) add field checks, such as `minutes_before` in 5, 10 or 15, to `sync_push` or the
  table (4.6, SEC-S-007).
- Synced row IDs share one primary key per table. A student can't overwrite another's row
  (`sync_push` rejects it), but one could take a predictable UUID v5 first, so its owner's op is
  refused for good. Subjects use v7 and preferences must use the user's ID, so TG5 is safe. Settle
  it before Stage 2 (`attendance_marks`) and Stage 6 (`syllabus_progress`): key those tables by
  `(user_id, id)`, or have `sync_push` recompute the v5 from the row (4.4.3).
- Seed cleanup (D5) is deferred: the seed files only upsert, so a row removed from a CSV, or one
  whose natural key changes (an event's title, an outcome's position), stays beside its
  replacement. Until a later task group adds the cleanup (it needs another Semgrep exception you
  approve, or a migration-defined function the files call), such a change needs a hand-written
  migration that deletes the old row.
