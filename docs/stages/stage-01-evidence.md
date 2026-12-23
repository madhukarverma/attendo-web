# Stage 1 evidence

Proof for each task group and exit gate (spec 0.2 step 6). Collected on 18 Dec 2026 (IST) in a
Linux cloud session and the Owner's Chrome, with `main` at 55888fe (PR #68). Every task group
merged through a pull request once its checks were green (the Owner's approval of 11 Dec 2026),
after a `reviewer` pass in a fresh context; the "as built" notes in
[stage-01-plan.md](stage-01-plan.md) record what changed on the way.

## Task groups

| Task group | Pull requests | Proof |
|---|---|---|
| TG1 plan, TG2 core rules | [#17](https://github.com/madhukarverma/attendo-web/pull/17) (written early), [#41](https://github.com/madhukarverma/attendo-web/pull/41) | Vitest in `packages/core`, each test named with its IDs, 100% coverage of the rules; fixtures are the real NIT Trichy rows plus a second institution with an 80% minimum (ACAD-F-001) |
| TG3 seed | [#43](https://github.com/madhukarverma/attendo-web/pull/43), [#58](https://github.com/madhukarverma/attendo-web/pull/58) | node:test suites in `scripts/seed/`: the parser, the 20.3 rules with the spec's vector, UUID v5 vectors computed by Python's `uuid.uuid5`, the drift check. CI applies the seed a second time after `db reset`, and `070_seed.test.sql` finds the same counts (59 courses, 249 units, 201 outcomes, 73 calendar events). #58 dropped a stray list dash from CA707 unit II |
| TG4 college pack tables | [#42](https://github.com/madhukarverma/attendo-web/pull/42) | `060_academics.test.sql`: a student reads only the published rows of their own institution, never a hidden second one; drafts and writes are for maintainers with MFA; each RPC refuses a foreign programme, a draft term, a hidden institution and a second consent |
| TG5 sync tables and RPCs | [#44](https://github.com/madhukarverma/attendo-web/pull/44) | `080_sync.test.sql`: idempotency, last writer wins, stale ops, the future-clock clamp, cross-user rejection (SYNC-203), soft deletes, the 101-op refusal, cursor paging, the advisory lock, no write grants on personal tables, `complete_onboarding` with and without subjects |
| TG6 offline engine | [#45](https://github.com/madhukarverma/attendo-web/pull/45), [#61](https://github.com/madhukarverma/attendo-web/pull/61) | Vitest with `fake-indexeddb` in `packages/sync`: outbox order, batches of 100, a refused change moved to `outbox_dead` after 5 attempts (SYNC-204), pulls that keep a newer pending change, the sign-out warning (SYNC-205) and then an empty device database. #61 builds the device engine in one place |
| TG7 auth server | [#46](https://github.com/madhukarverma/attendo-web/pull/46) | Unit tests per action with fake Supabase, Upstash and Turnstile: the 6th sign-in in 10 minutes gets AUTH-105, a failed Turnstile AUTH-108, a breached or short password AUTH-104, a reset signs the other sessions out, and no response carries a stack trace |
| TG8 auth screens | [#49](https://github.com/madhukarverma/attendo-web/pull/49), [#50](https://github.com/madhukarverma/attendo-web/pull/50) | Testing Library tests in jsdom (ADR-0030), among them the same screen for a new and an existing email (AUTH-F-008); Playwright on each auth screen with axe in both themes and no console warnings |
| TG9 UI kit | [#47](https://github.com/madhukarverma/attendo-web/pull/47) | 12 components with their stories; the story checks run axe in light and dark, sizes and motion, and since TG15 compare a screenshot of each story in both themes with its baseline (131 checks in CI's `test:visual`) |
| TG10 app shell | [#51](https://github.com/madhukarverma/attendo-web/pull/51) | Playwright as a seeded student: keyboard navigation, the selected tab, both breakpoints and axe on every `/app` page in both themes |
| TG11 onboarding | [#52](https://github.com/madhukarverma/attendo-web/pull/52) | Component tests for each step's loading, empty, error and content states; journey 1 onboards, reloads on step 3, resumes there and reaches Home with the welcome card |
| TG12 settings | [#53](https://github.com/madhukarverma/attendo-web/pull/53), [#54](https://github.com/madhukarverma/attendo-web/pull/54) | Playwright keeps theme and motion across a reload, and reduced motion starts at None; `journey-academics.spec.ts` (TG15) changes the semester, adds, edits and archives a subject, and a second browser reads each change back from the server |
| TG13 public site | [#55](https://github.com/madhukarverma/attendo-web/pull/55), [#60](https://github.com/madhukarverma/attendo-web/pull/60), [#59](https://github.com/madhukarverma/attendo-web/pull/59) | Journey 15 (`@smoke`, `@production`): every public page has its own title, a 120 to 160 character description, a canonical link, a share image and real HTML; axe on each; Lighthouse on `/` (PUB-N-013). #59 made the preview check pass on Vercel previews again |
| TG14 legal | [#63](https://github.com/madhukarverma/attendo-web/pull/63), [#64](https://github.com/madhukarverma/attendo-web/pull/64) | `/privacy` and `/terms` are built from `docs/legal/`, and anything outside their Markdown subset fails the build; you approved both as written on 17 Dec 2026 and named the Attendo Gmail as the grievance contact |
| TG15 release CI | [#65](https://github.com/madhukarverma/attendo-web/pull/65), [#66](https://github.com/madhukarverma/attendo-web/pull/66) | The Release workflow, the journeys on a local Supabase with the 14.3 test users, the visual baselines and Lighthouse on `/app` as a seeded student; the runs below |
| SEC-S-017 | [#67](https://github.com/madhukarverma/attendo-web/pull/67) | `check-headers.mjs` fails a page that answers `access-control-allow-origin: *` (only `/api/ical` may); the preview check runs it on each pull request's Vercel preview |
| TG16 close | [#68](https://github.com/madhukarverma/attendo-web/pull/68), this file's PR, the 0.1.0 version PR | `/changelog` from `apps/web/CHANGELOG.md` (PUB-F-002); what happened and what to do for each of the 18 error codes, kept equal to `docs/error-codes.md` by a test (spec 17); the threat model's Stage 1 tables; this file and STATUS.md |

## Exit gates

| Gate (spec 18, Stage 1) | Result | Proof |
|---|---|---|
| E2E journeys 1 and 15 pass | Pass | [CI on `main` at 55888fe](https://github.com/madhukarverma/attendo-web/actions/runs/50232092935): `web (build and smoke)` passed 151 Chromium tests against the local Supabase with the test users, among them journey 1 (`journey-sign-up.spec.ts`: sign up with email, verify through Mailpit, onboard with a reload on step 3, reach Home) and journey 15 (`public.spec.ts`, `smoke.spec.ts`). [Nightly](https://github.com/madhukarverma/attendo-web/actions/runs/50185586329) at b12f686 (PR #67): 594 tests on Chromium, WebKit, Pixel 7 and iPhone 14, all passed |
| Lighthouse on `/` meets PUB-N-013 | Pass | The same nightly run's Lighthouse job: `/`, `/sign-in` and `/app` as a seeded student, 3 runs each, every assertion in `lighthouserc.cjs` passed. The [preview check](https://github.com/madhukarverma/attendo-web/actions/runs/50232171085) on main's Vercel preview at 55888fe passed too: every header rule, then Lighthouse |
| pgTAP covers profiles and academics RLS | Pass | The `db` job at 55888fe: 9 files, 315 tests, "Result: PASS" (`010_profiles`, `050_role_matrix`, `060_academics`, `070_seed` and `080_sync` among them) |
| UAT: sign up with Google and email, onboard, switch theme and motion | Done on staging on 23 Dec 2026, but for the motion switch and your "accepted" | The staging section below: two accounts in `profiles`, each with its age, terms and onboarding times and 7 subjects, and the theme you picked saved in `user_preferences` (18:44 IST) |

The end-of-stage run (plan, Verification) is CI on `main` at 55888fe, each job on a fresh checkout
with `pnpm install --frozen-lockfile`: format, lint, typecheck, every package's tests, the seed
check, `check:map` (7 maps), `check:traceability` (85 IDs), the Storybook build and `test:visual`,
knip and `pnpm audit` (`ci`); Semgrep, OSV-Scanner and gitleaks (`security`); `supabase start`, the
migrations, the seed and `supabase test db` (`db`); the build, the page budgets, the public-env
leak check and the smoke set (`web`). Run again locally on 18 Dec 2026: 1,152 unit and tooling
tests pass (core 108, ui 168, db 25, sync 87, web 513, config 39, scripts 49, tooling 163).

Traceability: every Stage 1 ID has a row (53 of the table's 86 on 23 Dec 2026), each with its
tests but one: AUTH-F-007, Google joining an email account with the same verified address, is
Supabase Auth's own linking, so its row is a manual check that the UAT makes (step 4). Seven IDs
the plan only mentions belong to later stages or point at rules defined elsewhere, so they have no
row yet: ACAD-F-002, DATA-F-004, FDB-F-001, MOT-U-007, MOT-U-008, PERF-N-008 and SEC-S-013.

## Staging and the release dry run

- On 18 Dec 2026 you reset both database passwords and saved the new session pooler addresses as
  each GitHub environment's `SUPABASE_DB_URL` (the first staging address didn't parse, so it was
  done twice). [DB staging](https://github.com/madhukarverma/attendo-web/actions/runs/50233317348)
  at 55888fe then applied the three migrations and the college pack seed, and staging's
  `/api/health` (main's Vercel preview) answered `"status":"ok"` with `"db":"ok"`.
- [Release dry run](https://github.com/madhukarverma/attendo-web/actions/runs/50233598631) on
  `main` at 55888fe, started by Claude after the reset: the nightly checks passed (e2e on four
  browsers, Lighthouse, the audits); `main` was green; with the new production address,
  `supabase db push --dry-run` listed the three migrations production would get and the user
  count read back; it warned that no version was ready yet, as expected before the version PR,
  and changed nothing. The 0.1.0 version PR
  ([#69](https://github.com/madhukarverma/attendo-web/pull/69)) then made
  `node scripts/release.mjs version` print `0.1.0`.
- On 23 Dec 2026 staging got a stable address, https://attendo-staging.vercel.app (ADR-0033): its
  `/api/health` answered `"version":"0.1.0+617cb88"` with `"db":"ok"`. The same day staging got
  a Turnstile widget of its own, "Attendo staging": Cloudflare's always-pass test keys, which let
  staging take sign-ups from 18 Dec, also keyed its rate-limit hashes and made them reversible.
  You pasted its secret into Vercel's Preview `TURNSTILE_SECRET_KEY`, staging was rebuilt with it,
  and `/sign-up` there passes the real check. Fetched without cookies, staging's `/` and
  `/api/health` answer with Vercel Authentication's redirect, and with your session `/api/health`
  answers 200, so the domain is protected like every preview (SEC-S-019).
- Your first sign-up on staging (23 Dec 2026, 17:45 IST) brought no email, and Google sign-in
  failed. Supabase's Auth log named both causes: Gmail refused the saved password (`534 5.7.9
  Application-specific password required`) and Google the saved client secret (`invalid_client`).
  Sentry had the first one too ("Error sending confirmation email"). You saved a new App password
  and a new client secret in both projects, and the next sign-up's email went out at once
  (18:25 IST), into Gmail's Spam folder.
- You opened its link 8 minutes later. Supabase confirmed the address, but its default link signs
  in only within 5 minutes, in the browser that asked (`flow_state_expired`), so the app answered
  AUTH-103. Google on the same address then worked and joined that account (18:42 IST: one user,
  with Email and Google, AUTH-F-007). Both emails are now Attendo's own (`supabase/templates/`,
  in both hosted projects): their link leads to the site itself, in any browser, for the hour that
  Supabase keeps it. Journey 1's second test opens both links in browsers that didn't ask for
  them, then finds each used up. The reset email you then asked for on staging (18:49 IST) landed
  in your inbox, and its link set a new password.
- The review of that change found that the first version's links began at the redirect address the
  request names, which anyone can choose: a sender could put a sign-up token of their own into a
  genuine Attendo email and so sign a student in to the sender's account. It was reproduced on the
  local stack; the links now begin at the project's Site URL, in both hosted projects too.
- Your other Google account then got an account of its own (19:01 IST): you confirmed your age and
  the terms on `/welcome` 15 seconds later and finished onboarding at 19:02 (`profiles`).
- Supabase Auth's last TG7 settings are in both hosted projects since 23 Dec 2026: "Secure password
  change", the higher limits per IP address and the redirect lists
  ([06-supabase.md](../handoff/06-supabase.md)). Sign-up allows 60 an hour from one network, so
  that a class can sign up together (ADR-0034).
- Two high advisories in `domutils` (22 Dec 2026), inside a Storybook build tool, turned the audit
  gate red on every pull request and in the nightly run;
  [#73](https://github.com/madhukarverma/attendo-web/pull/73) lifted it with pnpm overrides
  (ADR-0021).
- The nightly Lighthouse check of `/app` (PERF-N-002, 0.90) passed on 19, 20 and 22 Dec 2026 and
  failed on [21 Dec](https://github.com/madhukarverma/attendo-web/actions/runs/50696359241) and
  [23 Dec](https://github.com/madhukarverma/attendo-web/actions/runs/51209731109) (dates in IST)
  on Total Blocking Time (a median of 0.84). The Release workflow runs the nightly checks first,
  so [#76](https://github.com/madhukarverma/attendo-web/pull/76) fixed it before the release. Most
  of the lost time was the check's own: its runs shared one Chrome, and Lighthouse's debugger
  walked what earlier loads had left on the page's heap, which took 0.1 off
  [3 of 5 runs](https://github.com/madhukarverma/attendo-web/actions/runs/51383464579/job/158759228296).
  With a new Chrome for each,
  [12 of 12 traced runs](https://github.com/madhukarverma/attendo-web/actions/runs/51385574953/job/158766364141)
  scored 0.99 or 1.00. `/app` also starts in shorter spells of work, and the median score decides.

## Threat model

`docs/security/threat-model.md` is at v2: STRIDE tables for Stage 1's auth, onboarding and college
pack, sync and public site, and its accepted risks (the D2 refresh-token limit, readable session
cookies under ADR-0029, limits that fail open after their timeouts, 60 sign-ups an hour from one
network under ADR-0034, emailed links that work in any browser, and suspension that only email
sign-in checks until the console stage), with review-log lines for TG16 and the UAT (SEC-S-030).

## Still to do (your steps)

- UAT on staging, https://attendo-staging.vercel.app (`main`'s newest build on the staging
  database, ADR-0033). You did steps 1, 2, 4 and 5 on 23 Dec 2026, and the theme half of step 3
  (the motion switch is left). Step 1 found the two email faults above; you haven't opened a
  sign-up email with the new text yet, but journey 1 opens one in every CI run. Google's sign-in
  screen is in Testing, so it lets in only its two test users, your two Google accounts.
  1. Sign up with email, using your main Google account's address, and confirm the mail from the
     Attendo Gmail (look in Spam too).
  2. Onboard through all four steps and reach Home with its welcome card.
  3. In Settings › Appearance switch the theme and the motion, reload, and see both kept.
  4. In Settings › Account sign out, then continue with Google on that same account: you land on
     Home in the same account, without the age and terms page (AUTH-F-007).
  5. Sign out and continue with Google on your other account: as a new account it asks for your
     age and the terms (`/welcome`), then onboards.
  6. Look at `/changelog` (you approved `/privacy` and `/terms` on 17 Dec 2026). Then say
     "accepted".
- On "accepted": run the Release workflow for 0.1.0 with "dry run" unticked (Actions › Release ›
  Run workflow), which applies production's first migrations and the seed, moves `production`,
  and checks the live headers and public pages. Then scan `/` and `/sign-in` on
  securityheaders.com (Stage 0 D6), and read the first Stage 1 production build's log together
  (SEC-S-027).
