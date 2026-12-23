# Stage 1 plan: Identity, onboarding, college pack, public landing (release 0.1.0)

- Status: Written by the Agent on 10 Dec 2026. On 10 Dec 2026 the Owner asked for every decision
  to be taken without approval questions while they are away, so each decision below takes its
  recommended option. The Owner can change any of them at the next check-in.
- Stage 0 task groups TG1 to TG19 merged by 12 Dec 2026; Stage 0 waits only for the Owner's
  steps (the restore drill, the LSP step and the acceptance test). On 12 Dec 2026 the Owner
  asked to keep building, so Stage 1 started before that acceptance (0.1 item 1 overrides 0.2
  step 8 here). Each pull request merges once its checks are green, under the Owner's approval
  of 11 Dec 2026.
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 1 turns the empty Stage 0 foundation into something a student can use: sign up with Google
or email, confirm they're 18 or older, accept the terms, pick their college, programme, semester
and subjects, and land in an app shell with placeholder tabs. It also seeds the NIT Trichy
college pack, starts the offline sync engine (for `subjects` and `user_preferences`), adds the
theme and motion settings, and ships the public landing page with the full SEO set. The stage
ends with release 0.1.0, the first production deploy.

Sources read: spec 0, 3.3, 4.2 to 4.5, 4.8, 5.2, 5.5, 6.0 to 6.9, 8.1, 8.2, 8.12, 8.15, 9.6,
9.8, 10, 11, 12, 13.1, 14.1 to 14.3, 15.2 to 15.7, 17, 18 (Stages 0 and 1), 19, 20.1 to 20.3;
`docs/stages/stage-00-plan.md`; `docs/stages/STATUS.md`. Supabase plan limits were checked in
its documentation on 10 Dec 2026.

---

## Decisions (taken as recommended, spec 0.5)

**D1. The leaked-password check** (AUTH-F-001 says Supabase's leaked-password protection)
Supabase offers that protection only on the Pro plan and above, which costs money (spec 3).
1. **Check Have I Been Pwned's Pwned Passwords range API ourselves, in the sign-up and
   reset-password server actions. Recommended.** It's free and needs no key. Only the first 5
   hex characters of the password's SHA-1 hash leave the server (k-anonymity), and the URL is
   fixed, so there's no SSRF surface (SEC-S-013). A breached password gets `AUTH-104` with the
   helper text "This password has appeared in a data breach. Choose another one." When the API
   doesn't answer within 2 seconds, the password is allowed and a counter is logged (no personal
   data).
2. Drop the check: length rule and strength meter only.
3. Move staging and production to Pro. Costs money, so not offered.

**D2. Idle sessions expire after 30 days** (AUTH-F-005)
Supabase's inactivity timeout is also Pro only. Its free default keeps sessions until sign-out.
1. **A sliding 30-day cookie. Recommended.** The `@supabase/ssr` cookies get `maxAge` 30 days,
   and the proxy writes them again whenever it refreshes the session. A browser left idle for 30
   days loses them and must sign in again. Refresh-token rotation and reuse detection (free) stay
   on. The limit: a refresh token copied off a device stays valid until "Sign out everywhere".
   The threat model records it.
2. Keep Supabase's default (no idle expiry).

**D3. The default theme** (6.1 says `theme default 'light'`; 8.12 says "Match device" is the
default)
1. **Store `system` by default, with values `light`, `dark` and `system`. Recommended.** 8.12 is
   the feature rule, and SET-F-010 is in this stage.
2. Default to `light`, following 6.1.

**D4. Where onboarding progress lives** (ONB-F-005: a reload returns to the same step)
1. **Work the step out from saved state. Recommended.** Steps 1 and 2 save to the profile through
   an RPC when the student taps "Continue". Step 3 writes the subjects through the sync engine.
   The step to resume is: no institution, step 1; no programme or term, step 2; no subjects in the
   term, step 3; otherwise step 4 (`onboardingStep` in `packages/core`). It works across devices.
   Ticks not yet saved stay in `sessionStorage`. At least one subject is needed to leave step 3.
2. A `profiles.onboarding_step` column. Extra state that can drift from the real data.
3. Local storage only. A reload on another device starts again.

**D5. How the NIT Trichy pack reaches staging and production** (6.9)
1. **Apply `supabase/seed/*.sql` after the migrations: `db-staging.yml` on every merge to `main`,
   and the Release workflow on production, with `psql --single-transaction`. Recommended.** The
   files are idempotent upserts with stable IDs, so applying them again changes only what the CSVs
   changed. The CSVs stay the source of truth until the Stage 9 console edits packs. Stage 9 must
   settle this before a maintainer edits a seeded row, because the next apply would overwrite it.
   Upserts never delete: a row removed from a CSV, or one whose natural key changes (an event's
   title is part of its ID; outcomes are keyed by their position), stays beside its replacement.
   The cleanup (deleting that institution's pack rows whose IDs the CSVs no longer produce) is
   deferred: generating its `delete` statements would need a third Semgrep exception, which the
   Owner hasn't approved. Until a later task group adds it (another approved exception, or a
   migration-defined function the files call), a removed or renamed CSV row needs a hand-written
   migration (STATUS open issues).
2. Copy the pack into a migration. Every CSV fix then needs a new migration.

**D6. IDs of seeded rows**
1. **UUID v5 of a natural key, with the 4.4.3 namespace (for example `seed|courses|nitt|MCA|CA711`).
   Recommended.** Course units are keyed by their unit number (I, II), so a student's saved
   syllabus progress keeps pointing at the same unit after a re-seed.
2. Random IDs with natural-key upserts. Units, outcomes and calendar events have no natural
   unique key, so they couldn't be upserted.

**D7. The password strength meter** (AUTH-F-001). No meter library is in 3.3.
1. **A small, deterministic rule in `packages/core`: length bands, character variety, and
   penalties for runs and common words. Advisory only; only the length rules block.
   Recommended.**
2. `zxcvbn-ts`. Its dictionaries are about 400 KB, which breaks the 150 KB budget of the sign-up
   page (PERF-N-003, ADR-0026), and it needs an ADR (0.4.5).

**D8. Legal pages** (0.5: legal text going live is the Owner's call)
1. **Templates in `docs/legal/`, shown on `/privacy` and `/terms` on staging. The production
   release 0.1.0 waits for the Owner's review in the UAT. Recommended.**
2. Placeholder pages until the Owner writes the text.

**D9. Pull requests while Stage 0 is open**
1. **Merge each pull request in order once its checks are green. Recommended.** The Owner
   approved this on 11 Dec 2026 for the whole build. TG1 to TG3 were built together while Stage 0
   was open. TG1 and TG2 arrive in one PR; TG3 gets its own, because CI's Semgrep rule SEC-S-008
   flags the generator and an exception needs the Owner's answer. The Owner allowed two marked
   exceptions on 12 Dec 2026 (the two statement lines in `scripts/seed`, with table and column
   names allowlisted), so TG3 lands after TG4. Later task groups get one PR each, as usual.

### Spec clarifications (taken along with the decisions)

- a. `programmes.batch_label text null` (at most 40 characters) holds the class group name prefix
  from `institution_nitt.csv` ("MCA 2026-29"). 6.9 asks for the prefix, but 6.2 has no column for
  it. Stage 4 uses it to suggest group names.
- b. The seeded calendar events carry `programme_id` = MCA, because their semester tags are MCA
  semesters.
- c. ONB-F-001 "while `multi_institution` is off, only NIT Trichy is shown" is met by the data,
  not by code: onboarding lists institutions with `status = 'active'`. NIT Trichy is the only
  active one, and a new college stays `hidden` until Stage 11 turns the flag on, so no code names
  NIT Trichy (ACAD-F-001). A list with exactly one entry is preselected; the same rule preselects
  MCA.
- d. RLS lets any signed-in user read institutions with `status = 'active'` (name and city only
  matter), because step 1 runs before the student has an institution. Everything else in the
  pack stays "published and same institution" (6.7).
- e. ONB-F-002, when no term of the chosen semester contains today or starts later: the latest
  past term is used, so a student who joins late can still finish onboarding.
- f. ONB-F-003: subject colours (`color_index`) count 0 to 7 in the order the subjects are listed,
  then wrap.
- g. Passwords longer than 72 bytes get `AUTH-104` (the bcrypt limit Supabase enforces).
- h. Display names are trimmed, inner runs of spaces become one space, and control characters are
  refused. Length counts characters the way Postgres `char_length` does.
- i. `user_preferences` gets its row on the first change, written by the sync engine like any
  other synced row. Until then the app uses the 6.1 and 6.6 defaults (with D3).
- j. `scripts/` becomes a workspace package (`@attendo/scripts`) so turbo runs its lint, type
  check and tests. Scripts are TypeScript that Node 26 runs directly (type stripping), with `.ts`
  import extensions. No new dependency: the CSV parser and UUID v5 are written by hand.
- k. The seed drift check is a unit test ("6.9 committed seed SQL matches the CSVs") and also
  `seed:check`, which CI runs as its own uncached step so a turbo cache hit can't skip it. It
  fails on a stale, removed or hand-written `.sql` file in `supabase/seed/`.
- l. `packages/core` imports leave out the file extension, like Stage 0 TG6's files (Bundler
  resolution). Node scripts don't import core. Core's type names match the Stage 3 pull request
  (`CourseRecord`, `ElectiveSlotRecord`, `TermRecord`) so both merge cleanly.
- m. The 5.3 nickname has no Stage 1 screen (Home cards start in Stage 2), so it's built in
  Stage 2.
- n. Decided by the Owner on 12 Dec 2026 (decision card): keep the cookies readable (ADR-0029;
  spec AUTH-F-005 updated). The question, as asked: AUTH-F-005 asked for `HttpOnly` session cookies,
  but `@supabase/ssr` leaves them readable by the browser client, which the sync engine (4.4: the
  browser calls the sync RPCs with the user's session, 4.6) needs. Until the Owner chooses, TG7
  keeps the library's behaviour, as Stage 0 already had it, and adds `Secure` (except on a local
  http server), `SameSite=Lax` and the 30-day lifetime (D2). The risk: a script running on one
  of the site's pages could read the session. Signed-in pages have the nonce CSP (SEC-S-028);
  pre-rendered public pages allow inline scripts (ADR-0023) but carry no user content. The
  choice, before TG10 wires sync: keep them readable (recorded in an ADR), or make them
  `HttpOnly` and send the browser's Supabase calls through a server route that adds the session.
- o. Decided by the Owner on 12 Dec 2026 (decision card): CSS transitions from the motion registry
  for taps and toggles, Motion values for gestures (ADR-0028; spec 9.8 MOT-U-009 updated). The
  question, as asked (with TG9): MOT-U-009 says every animation can be
  interrupted and continue from its current value, "(Motion values, no CSS keyframes for
  interactive elements)", and 9.8 gives the registry in Motion for React terms. TG9's taps and
  toggles (press, pill slide, toast) use CSS transitions timed from the registry instead
  (ADR-0028): the same curves, interruptible from the current position, no keyframes, but the
  velocity isn't carried when interrupted, and no Motion JavaScript reaches public pages (137.5 of
  150 KB). Until the Owner chooses, TG9 keeps the CSS transitions and gestures use Motion values
  from Stage 2. The choice: keep this (spec 9.8 then says CSS transitions for taps, Motion values
  for gestures), or Motion for React in every component now.

---

## Versions

Packages first used in Stage 1 are pinned when they're added, each checked with `pnpm view` at
install, and ADR-0021 is updated in that PR. Expected majors (3.3): `@supabase/supabase-js` 2 and
`@supabase/ssr`, `@upstash/ratelimit` 2 and `@upstash/redis`, `dexie` 4 and `dexie-react-hooks`,
`@tanstack/react-query` 5, `react-hook-form` 7 and `@hookform/resolvers`, `zod` 4, the Radix
primitives, `@phosphor-icons/react` 2, `sonner` 2, `fake-indexeddb`, `@testing-library/react`,
`@testing-library/user-event`, `@axe-core/playwright`, `@lhci/cli`. TG2 adds `vitest` 5.1.2 and
`@vitest/coverage-v8` 5.1.2 to `packages/core`, the versions Stage 0 TG6 plans.

---

## Task groups (one PR each, about 400 changed lines excluding tests and generated files)

Every PR follows the Stage 0 routine: the 15.5 gates locally, the PR template, a reviewer pass in
a fresh context, the CLAUDE.md map in the same PR, and a tick in STATUS.md.

**TG1 `docs/stage1-plan`: save the plan and status** (built)
- Files: this plan; STATUS.md (Stage 1 row and task groups); CLAUDE.md map rows.
- Proof: docs only, reviewed in the PR.

**TG2 `feat/stage1-core-rules`: onboarding, short-name, password and display-name rules** (built)
- IDs: ONB-F-001, ONB-F-002, ONB-F-003, ONB-F-005, AUTH-F-001, AUTH-F-002, ACAD-F-001, 5.2;
  D4, D7; clarifications c, e, f, g, h, l.
- Files in `packages/core/src/`:
  - `academics/short-name.ts` (`shortName`, `isLab`) and `academics/types.ts`;
  - `onboarding/institutions.ts` (`selectableInstitutions`, `soleOptionId`);
  - `onboarding/terms.ts` (`availableSemesters`, `termForSemester`);
  - `onboarding/subjects.ts` (`subjectChoices`, `buildSubjectDrafts`);
  - `onboarding/steps.ts` (`onboardingStep`);
  - `auth/password.ts` (`checkPassword`, `passwordStrength`) and `auth/display-name.ts`;
  - the package files, Vitest with the 95% gate, `CLAUDE.md`.
- Proof: Vitest, every test named with its ID; 100% coverage. Fixtures are the real NIT Trichy
  rows and dates, plus a second institution with an 80% minimum (ACAD-F-001).
- Merge note: Stage 0 TG6 created the same package (`clock.ts`, `ids.ts`); the port is a union
  of `index.ts`, `CLAUDE.md` and the coverage settings.

**TG3 `feat/stage1-seed`: seed SQL from the CSVs** (built)
- IDs: 6.9, 6.2, 19.1, 20.3; D5, D6; clarifications a, b, j, k.
- Files:
  - `scripts/` as `@attendo/scripts`: `seed-from-csv.ts` (writes the files; `--check` fails on
    drift), `seed/{csv,curriculum,sql,pack,render,files}.ts`, tests, `CLAUDE.md`;
  - `supabase/seed/00_institution_nitt.sql` to `07_nitt_academic_calendar_2027_jan.sql`, in
    foreign-key order;
  - root: `pnpm-workspace.yaml`, `eslint.config.js`, `knip.json`, `package.json`
    (`pnpm seed:generate`).
- Proof: node:test suites for the parser, the 20.3 rules (the spec vector), validation with
  file and line, rendering, UUID v5 vectors computed by Python's `uuid.uuid5`, the real pack's
  counts (59 courses, 26 electives, 5 slots, 57 syllabus courses, 2 terms, 31 and 42 events,
  7 grades), and the drift check. Applied twice to a scratch Postgres 16 with the 6.2 tables:
  the same counts both times (249 units, 201 outcomes, 73 events).
- Merge note: TG3 lands after TG4, so `supabase/config.jsonc` keeps seeding on (`./seed/*.sql`)
  and `db reset` loads the pack. It also takes TG4's seed steps: CI applies the seed a second
  time after the reset (uncached `seed:check` first), `db-staging.yml` applies it after the
  migrations, and `supabase/tests/070_seed.test.sql` checks the counts. The generator's two
  statement lines carry the Owner-approved Semgrep exception (12 Dec 2026), and `upsert` refuses
  any table or column name that isn't a plain identifier. The D5 cleanup is deferred (see D5).

**TG4 `feat/stage1-academics-db`: college pack tables, RLS and the profile links**
- Needs: Stage 0 TG9.
- IDs: ACAD-F-001, 6.2, 6.7 (academics rows), 6.8, SEC-S-003, SEC-S-023; Stage 0 clarification b;
  clarifications a, d; D5.
- Files:
  - a migration with the 6.2 tables, their checks and uniques, `programmes.batch_label`, the
    `calendar_events (institution_id, starts_on)` index, RLS per 6.7 with clarification d, and
    write policies for maintainer and above (`has_platform_role`);
  - the `profiles` foreign keys to institutions, programmes and terms;
  - the RPC `set_academic_context(institution, programme, term)`: `SECURITY DEFINER`,
    `search_path = public`; the institution is active, the programme is its own, and the term is
    published and belongs to the programme;
  - the RPC `record_consent(display_name, terms_version)` for `/welcome`, which sets
    `age_confirmed_at` and `terms_version` only while they're null;
  - (moved to TG3, which merges after TG4 because its Semgrep exceptions waited for the Owner:
    the seed files under `supabase/config.jsonc`'s seed paths and `db-staging.yml` applying the
    seed after migrations (D5). The stale-row cleanup of D5 is deferred.)
  - pack edits need an aal2 session as well as the staff role (`is_pack_editor()`, SEC-S-006).
- Proof: pgTAP:
  - published rows of one's own institution allowed; drafts denied to students and allowed to
    maintainers; anonymous denied;
  - a second, hidden institution with its own student: neither sees the other's rows
    (ACAD-F-001);
  - writes denied to students and allowed to maintainers;
  - each RPC refuses a foreign programme, a draft term, a hidden institution and a second consent;
  - the seed applied twice keeps the same counts (with TG3).

**TG5 `feat/stage1-sync-db`: synced tables and the sync RPCs**
- Needs: TG4.
- IDs: 4.4.2, 4.4.5, 4.4.6, 4.4.10 (pgTAP), 6.1 `user_preferences`, 6.4 `subjects`, 6.5
  `sync_applied_ops`, 6.7, 6.8, SEC-S-018 (100 ops, 500 rows), SEC-S-023, SYNC-203; D3, D4.
- Files:
  - a migration with `subjects`, `user_preferences` (theme `light|dark|system`, default
    `system`; motion `apple|none`; the 6.6 JSON defaults), `sync_applied_ops`, the `updated_at`
    and `sync_seq` triggers, select-only RLS on own rows, and the `(user_id, sync_seq)` indexes;
  - `sync_push(ops jsonb)` and `sync_pull(since_seq, limit)` with a per-table allow-list (later
    stages add their tables). `sync_push` also checks that a subject's `term_id` and `course_id`
    belong to the caller's programme (IDOR, SEC-S-023);
  - the RPC `complete_onboarding()`: needs a term and at least one subject in it, then sets
    `onboarded_at`;
  - `purge_sync_applied_ops()` (older than 30 days, PRV-P-007), called by the daily job.
- Proof: pgTAP for idempotency, last writer wins, stale ops, the future-clock clamp, cross-user
  rejection (`SYNC-203`), soft deletes, the 101-op refusal, cursor paging, the advisory lock,
  no write grants on personal tables, and `complete_onboarding` with and without subjects.
- Built (12 Dec 2026), with these readings of 4.4.5 and 4.4.6:
  - rows travel as JSON objects keyed by column name, the shape `sync_pull` returns; keys a row
    leaves out keep their stored value, so the engine may send only what changed;
  - a refused op comes back `rejected` with `SYNC-203` (another user's row, row ID or op ID, an
    unknown table or op, a bad value or check) and is not recorded, so the device can retry it;
    a replayed op ID of the caller's own reports `applied`;
  - a link to a term or course is checked when it is new or changes, so a student who changes
    programme can still edit older subjects; the term must be published;
  - a delete of a row the server never had is `applied` and creates nothing;
  - `subjects.term_id` and `course_id` restrict deletes, like the pack's own keys: a cascade would
    change rows outside `sync_push` and its lock, so a device's cursor could skip them;
  - `sync_pull(p_since_seq, p_limit)` refuses a limit outside 1 to 500 and returns
    `{ rows: [{ table, row }], max_seq }`;
  - `complete_onboarding()` returns the time it set, and the same time on a second call;
  - `purge_sync_applied_ops()` runs only with the service role. The daily job calls it once the
    internal jobs have that role (STATUS open issues).

**TG6 `feat/stage1-sync-engine`: the offline engine for subjects and preferences**
- Needs: Stage 0 TG6 (IDs, Clock). Starts against TG5's contract before TG5 merges.
- IDs: 4.4.1, 4.4.3, 4.4.4, 4.4.5, 4.4.6, 4.4.7, 4.4.8, 4.4.9, SYNC-201 to SYNC-205, SEC-S-007.
- Files:
  - `packages/db/src/schemas/{subjects,user-preferences}.ts`: strict Zod schemas (unknown keys
    rejected);
  - `packages/sync/src/`: `db.ts` (Dexie schema), `outbox.ts`, `push.ts`, `pull.ts`, `engine.ts`
    (start, focus, `online`, every 60 seconds while visible, 2 seconds after a write),
    `status.ts` (the chip states), `sign-out.ts`, and a `SyncTransport` interface so tests use a
    fake server with the same last-writer-wins rules;
  - `packages/sync/CLAUDE.md`.
- Proof: Vitest with `fake-indexeddb`, 90% coverage: outbox order, batches of 100, applied and
  stale entries removed, rejected entries retried and moved to `outbox_dead` after 5 attempts
  (`SYNC-204`), pulls that don't overwrite a newer pending local change, cursor paging, the
  debounce with fake timers, and the sign-out warning (`SYNC-205`) followed by a cleared Dexie.

- Built (12 Dec 2026):
  - the schemas are strict at every level, the 6.6 JSON included, and count lengths in code
    points like `char_length`; `userPreferencesDefaults()` returns the column defaults;
  - pulled rows aren't checked again (the server checked them), and keep only the columns this
    version knows, so a column a later migration adds doesn't break an older app's next save (the
    server keeps its value, since keys a pushed row leaves out keep their stored value); a table
    this version doesn't know is skipped;
  - after a stale answer, unless a later change of the row still waits, the cursor moves back to
    just before the row's last known `sync_seq` (0 if the device never pulled it), so the next
    pull fetches the version that won even when the device had already pulled past it; local
    writes keep the server's `sync_seq`, `updated_at` and `created_at` for this. sync_push
    answers a replayed op "applied" even when it was stale the first time, so entries are marked
    `sent` before the call and an "applied" on a marked entry is treated as possibly stale;
  - `client_updated_at` is compared to the microsecond, as Postgres does, without relying on
    `Date.parse` reading 6 fractional digits;
  - the chip shows "Saving" only while a push is in flight, never for a pull alone;
  - each outbox entry is sent at most once per push, so a refused one waits for the next sync
    rather than using up its 5 attempts at once; "Retry" on the SYNC-204 banner puts dead entries
    back in their order;
  - the engine runs one sync at a time and remembers a request made during a run; transport
    failures become `lastError` (SYNC-201, or SYNC-202 for an expired session);
  - sign-out deletes the user's whole database (one per user, `attendo-sync-<user id>`), after
    `stop()` and waiting for a run already going; a stopped engine skips runs and refuses writes;
  - carried to TG10: with two tabs open each runs an engine on the same database, so both can
    settle the same entries; TG10 wires the engine behind a Web Lock (one engine per user);
  - the service worker's Background Sync (`attendo-sync`) comes with the worker in Stage 2.

**TG7 `feat/stage1-auth-server`: sign-up, sign-in and recovery on the server**
- Needs: Stage 0 TG10, TG11, TG12, TG14.
- IDs: AUTH-F-001 to AUTH-F-009, SEC-S-004, SEC-S-007, SEC-S-010, SEC-S-014, SEC-S-015, SEC-S-018,
  SEC-S-024, PRV-P-002; D1, D2.
- Files:
  - `apps/web/src/features/auth/server/`: sign up, sign in, forgot password, reset password,
    resend verification, record consent, sign out, and sign out everywhere, each a server action
    with Zod built on the core rules;
  - `src/server/turnstile.ts` (`AUTH-108`), `src/server/rate-limit.ts` (the SEC-S-018 windows,
    plus resend at 1 a minute and 5 a day; email keys are hashed before they reach Upstash),
    `src/server/pwned-passwords.ts` (D1);
  - `/auth/callback` (code exchange, the safe `next`, `AUTH-106` and `AUTH-107`);
  - `src/lib/legal.ts` (the current `terms_version`); the cookie options (D2).
- Proof: unit tests per action with fake Supabase, Upstash and Turnstile:
  - an existing email gets the same screen as a new one (AUTH-F-008);
  - the 6th sign-in in 10 minutes gets `AUTH-105`;
  - a failed Turnstile gets `AUTH-108`; a breached or 9-character password gets `AUTH-104`;
  - a reset signs out the other sessions; no response carries a stack trace.
- Owner steps (names only; you enter the values):
  - Supabase Auth, staging and production: custom SMTP with the Gmail app password (`SMTP_HOST`,
    `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`); confirm email on; email OTP and link
    expiry 3600 seconds; refresh-token rotation on; the Google provider with
    `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`; raise the email rate limit that
    applies once custom SMTP is on;
  - Google Cloud: add each project's `https://<ref>.supabase.co/auth/v1/callback` as an
    authorised redirect URI.
  - Supabase Auth, both projects: raise the "sign-ups and sign-ins" and token-refresh rate limits
    (per IP; every server action comes from Vercel's addresses), and turn on "Secure password
    change" so a password change needs a recent sign-in;
  - Supabase Auth, both projects: add `https://attendo-web-lovat.vercel.app/**` to the redirect
    URLs (today only `http://localhost:3000/**` is there). Recommended: switch the confirm-signup
    and reset-password templates to
    `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup` (`type=recovery` for
    the reset), so a link opened in another browser than the one that asked still works.
- Built (PR for TG7):
  - `apps/web/src/features/auth/`: `schemas.ts`, and in `server/` one file per action as a pure
    function of `AuthDeps` (`deps.ts`), wrapped by `actions.ts` (`'use server'`), which redirects
    on success; tests pass fakes from `src/test/auth-fakes.ts`;
  - order of checks: Zod, then Turnstile, then the rate limit, then the leaked-password check,
    then Supabase. Upstash fails open after 1 second with a `rate_limit_unavailable` warning
    (Supabase's own limits still apply); Turnstile fails closed after 5 seconds; Pwned
    Passwords allows the password after 2 seconds with a `pwned_unavailable` warning;
  - signing in with an unverified email sends a new verification mail (within the resend
    limits) and answers `AUTH-102`; a suspended account is signed out again with `AUTH-109`
    and the date;
  - `/auth/callback` takes both a PKCE `code` (Google, and email links with Supabase's default
    templates) and a `token_hash` with its `type`; Google's redirect carries `flow=google` so
    its failures get `AUTH-106` or `AUTH-107`;
  - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` and `TURNSTILE_SECRET_KEY` are now
    required (clarification h; Vercel has them for every environment); Vitest, Playwright,
    the leak check and `nightly.yml` set placeholders;
  - the rate-limit keys are an HMAC with `TURNSTILE_SECRET_KEY` as the key (Upstash never sees
    it), because a plain hash of an IPv4 address or a roll-number email can be reversed; their
    prefix names the environment (`attendo:production:signIn`), as the shared database needs;
  - Supabase's own mail limit (`over_email_send_rate_limit`) counts only mails it sends, which
    depends on whether the address has an account, so sign-up, reset and resend answer it as if
    the mail went (with an `email_rate_limited` warning); `SYS-429` comes only from the Upstash
    windows and Supabase's per-IP limit;
  - @supabase/ssr 0.12.7 writes its own 400-day `maxAge` whatever `cookieOptions` say, so each
    client's `setAll` sets the 30 days itself (the browser client gets its own `document.cookie`
    methods for this); `proxy.test.ts` checks the cookie actually written;
  - a profile that can't be read during sign-in signs the visitor out again with `SYS-500`, so
    the suspension check fails closed;
  - server actions call Supabase from Vercel's addresses, which every student shares, so
    Supabase's per-IP auth limits must be raised (Owner step); the Upstash windows keep the
    per-visitor limit;
  - each feature's `index.ts` is a knip entry, like the packages' entry files: its exports are
    the module's API, used by the screens in TG8;
  - AUTH-F-007 (linking) needs no code: Supabase links a Google sign-in to a verified email
    account by itself.

**TG8 `feat/stage1-auth-screens`: the auth pages and `/welcome`**
- Needs: TG7, TG9.
- IDs: AUTH-F-001 (the meter), AUTH-F-002, AUTH-F-003 (`/verify-email`), AUTH-F-004, AUTH-F-008,
  AUTH-F-009 (the Google button), PRV-P-002, SEC-S-007 (the schemas in the browser), PERF-N-015
  (Turnstile only where it's used), A11Y-N-001.
- Files: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` and
  `/welcome`; `features/auth/components/` (forms, the meter, a Turnstile widget loaded only on
  these pages, the Google button with `signInWithOAuth`); `auth.*` and `errors.AUTH-1xx` in
  `messages/en.json`.
- Proof: Testing Library tests (70%); Playwright for the sign-up part of journey 1; axe in both
  themes; no console errors.
- Built (PR for TG8):
  - Each screen is a server component in `features/auth/components/<name>-screen.tsx` that
    resolves its copy from `messages/en.json` and passes it, as props, to a client form (no
    next-intl client runtime in the browser). Route files only render the screen.
  - Every form checks its input with the same Zod schema as its server action (4.6, SEC-S-007).
    The schemas are written with `zod/mini` and load after the page (`loadSchemas`), because
    Zod's core is about 22 KB, more than the sign-in pages have left of the 150 KB public budget
    (PERF-N-003, ADR-0026). `apps/web/package.json` declares `"sideEffects": ["*.css"]`, so each
    page ships only its own form. First loads: `/sign-up` 149.6 KB, the others 145.7 to 146.8 KB.
  - The browser's own checks stop an incomplete form: `required`, `minLength`, and, set from
    en.json as the student types, the schema's email pattern (shared in `email-pattern.ts`, so
    "name@gmail" stops with a hint) and the tidied name's length. The schema then only refuses
    what the browser can't check (a password over 72 bytes) or a tampered request (SYS-900). A
    failure shows "{message} ({CODE})" above the button with the "Report this problem" link
    (9.6), which opens the code's help page until the feedback form (FDB-F-001, Stage 8). AUTH-104
    shows under the password, naming a breach when D1 found one, and moves focus to the field so
    a screen reader reads it; the strength line describes the input.
  - A call that throws shows SYS-900 and is reported to Sentry with that code (0.6); Sentry's
    module loads only then. The sign-up and privacy links open in a new tab (announced), so a
    half-filled form isn't lost. A sign-in forgets the address kept for "Resend email".
  - Turnstile follows a theme fixed in Settings (`data-theme`, SET-F-010), and below 300 px of
    form width (a 320 px phone) uses its compact size.
  - Turnstile loads only on `/sign-up` and `/forgot-password`, added by the widget after the
    page's own code, so `'strict-dynamic'` lets it run; a token works once, so the widget resets
    after every answer. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is now required (clarification h; Vercel
    has it); CI and tests use Cloudflare's documented test site key.
  - Google sign-in loads the Supabase browser client only when pressed.
  - After a sign-up, `/verify-email` offers "Resend email" with the address from this tab's
    sessionStorage (never in the address bar), and waits a minute after each send.
  - Component tests render in jsdom with Testing Library (ADR-0030, the Owner's approval of
    12 Dec 2026).
  - Proof: `apps/web/src/features/auth/components/*.test.tsx` and `schemas.test.ts`;
    `apps/web/e2e/auth.spec.ts` (the sign-up form up to the server's answer, sign-in through the
    server action, the callback codes, `/verify-email`, "Forgot password", axe on the sign-up
    form with its error note in both themes) and the smoke set's axe pass over every auth screen
    with a stand-in Turnstile (`e2e/turnstile.ts`). This job has no Supabase, so the
    sign-up journey stops at the server's answer (AUTH-108, the stand-in token); the rest of
    journey 1 (the mail through Mailpit, onboarding, Home) arrives with TG15. `/welcome` needs a
    signed-in Google account, so its axe run in a browser also waits for TG15; until then the
    smoke set's pass covers its signed-out redirect and the unit tests cover the form.

**TG9 `feat/stage1-ui-kit`: the components Stage 1 uses**
- Needs: Stage 0 TG7, TG8.
- IDs: 9.6, DS-U-001, MOT-U-001, MOT-U-005, MOT-U-007 to MOT-U-009, A11Y-N-001, A11Y-N-002;
  clarification o (MOT-U-002 moved to TG10).
- Files: `packages/ui/src/components/`: Button, IconButton, TextField, Card, SegmentedControl,
  Chip, Toast (sonner), EmptyState, ErrorNote, Skeleton, Navigation and a progress-dots
  indicator, each with stories for every state; `packages/ui/src/theme/resolve-theme.ts`
  (SET-F-010: `system` follows `prefers-color-scheme` live).
- Proof: unit tests (80%), Storybook build, Playwright screenshot tests of each story state.
- Built (PR for TG9):
  - `packages/ui/src/components/`, one file per component, imported one at a time
    (`@attendo/ui/components/button`) so a server page never pulls in a client one (only
    SegmentedControl and Toast are client components); `MotionRoot` sets the motion variables for
    everything inside it. No user-facing strings in the package: every label is a prop. A
    loading button stays focusable (`aria-disabled`, presses blocked), so focus isn't lost
    mid-submit; the Toaster takes the region's label from the app.
  - Styles are plain CSS on the tokens in `packages/ui/components.css`, not Tailwind classes: the
    app needs no scan of this package and Storybook needs no Tailwind. The file puts its rules in
    the `components` cascade layer (Tailwind's, in the app, so utilities still win), except the
    toast rules: sonner injects its own stylesheet unlayered, which beats any layer, so those stay
    unlayered and more specific, and time toasts from the registry (no 400 ms, no height).
  - Motion: simple state changes (press, pill slide, toast entry) are CSS transitions timed from
    the registry by `src/motion/css.ts`, which turns each spring into the same curve Motion for
    React plays (a CSS `linear()` of 30 points, the way Motion's own CSS output does). CSS
    transitions are interruptible and continue from the current value (MOT-U-009). Motion for
    React arrives with the first gesture (Stage 2), which keeps public pages within PERF-N-003.
    This reading of MOT-U-009 was clarification o; the Owner chose it on 12 Dec 2026.
    Loop periods (spinner, shimmer) are named variables: the registry only turns loops on or off.
  - Error text stays `--ink` with the icon in `--bad`: `--bad` meets only 3:1 on paper, so it
    can't carry text (A11Y-N-002).
  - Proof: unit tests at 100% of `src/**/*.{ts,tsx}` (components rendered with `react-dom/server`
    in `src/components/components.test.tsx`; stories and Foundations don't count); Storybook
    builds; `packages/ui/e2e/stories.spec.ts`
    (Playwright on the built Storybook, run in the `ci` job when Storybook builds) opens all 52
    stories in Light and Dark with axe (WCAG 2.2 AA tags, any violation fails), keeps a screenshot
    of each as the `story-screenshots` artifact, measures the 9.6 sizes (48 and 40 px buttons
    with a 44 px hit area, 44 px icon buttons, 48 px fields, 44 px segmented control, 32 px chips,
    a 64 px bottom bar, a 248 px sidebar, toasts above the bar, the toast's focus ring) and checks
    MOT-U-005, MOT-U-009, the toast's registry timing and None mode (SET-F-030) in the browser. Pixel baselines aren't compared, because fonts render
    differently between machines; the sizes are measured instead.
  - Carried: MOT-U-002 (the 120 ms tab cross-fade) to TG10's shell; MOT-U-007 (list stagger) and
    MOT-U-008 (menus from their trigger) to the first lists and menus (Stage 2 on). The 14.1
    "reviewed diffs" of screenshots go to TG15: baselines must come from one fixed machine, so
    TG15 runs the story checks in the Playwright container image in CI, stores its screenshots as
    the baselines, and compares against them from then on.

**TG10 `feat/stage1-app-shell`: the app shell and placeholder tabs**
- Needs: TG6, TG9.
- IDs: 9.6 Navigation, 4.3 `/app/*`, 4.4.8 (the status chip), the one-time welcome card (8.2
  "Finish"), 9.12, MOT-U-002 (the 120 ms tab cross-fade, carried from TG9).
- Files: the `/app` layout (bottom bar under 1024 px, sidebar from 1024 px), placeholder pages for
  Home, Classes, Tasks, Focus and Stats plus the sidebar's other items, each with its 9.12 empty
  state; the sync provider (TanStack Query plus the engine, run by one tab at a time through a
  Web Lock, carried from TG6's review); the status chip; the welcome card.
- Proof: Playwright for keyboard navigation, the selected item, both breakpoints and axe; a unit
  test that the welcome card shows once.
- Built (PR for TG10):
  - `/app/layout.tsx` reads the user's id from the session (`getClaims`) and renders `AppShell`
    (`apps/web/src/app/app/_components/`): the UI kit's Navigation (the 5 primary destinations as
    a bottom bar under 1024 px; from 1024 px the 248 px sidebar with the other six), a header with
    the sync chip and, on phones, links to Notifications and Settings (9.9), and the page. Copy
    comes from `messages/en.json` (`shell.*`) on the server, as in the auth screens.
  - Every tab has a placeholder page: its h1 and a 9.12 empty state that says what will show
    there (`shell.soon.*`). Stats uses the 9.12 title. Mascots and actions arrive with the
    features, since an action that goes nowhere would mislead.
  - `SyncProvider` (`apps/web/src/lib/sync/`) gives pages a TanStack Query client (staleTime
    60 s, PERF-N-008) and starts sync: each tab asks for the Web Lock `attendo-sync:<user id>`;
    the holder loads the engine (its own chunk, with Dexie and the Supabase client) and runs it;
    the others follow its chip over a BroadcastChannel of the same name, ask it to sync on their
    own focus, return to view, `online` and every minute, and take over when it closes. Only the
    chip's state and those requests cross tabs; an engine that fails to start is reported (UUIDs
    in any Sentry text become `[id]`) and frees the lock. A browser without Web Locks runs the engine in
    each tab, which the server tolerates (each op is applied once).
  - MOT-U-002: the registry gains a `tab` token (120 ms on the enter curve, instant in None
    mode), as `--motion-tab-duration` and `-easing`; the shell keys each page's wrapper by its
    path, and `@starting-style` fades it in. Motion follows the device's reduced-motion setting
    until Settings saves a choice (TG12); a CSS guard keeps the first paint still too.
  - The welcome card (8.2) shows on `/app?welcome=1` and takes the parameter out of the address
    at once, so a reload never shows it again; TG11's finish opens that address.
  - Proof: unit tests for the shell (destinations, the current item, the header links and their
    place before the navigation, every chip state, the motion mode), the tab coordination (first
    tab leads, a second follows, asks it to sync on its own triggers and takes over, a closed
    waiter never runs, a cleanup while the engine loads, a failed engine is reported and frees
    the lock, no Web Locks), the engine start and stop order, the provider and the welcome card.
    The smoke set's `e2e/shell.spec.ts` covers the keyboard order with the focus ring, the
    current item, both breakpoints and axe in both themes. The real `/app` pages need a
    signed-in, onboarded user, and that job has no Supabase, so it runs on `/e2e/shell`: the
    same `AppFrame` around a placeholder tab, a 404 unless Playwright's server sets
    `ATTENDO_E2E=on` and always on Vercel, like `/api/e2e/error`. The budget check measures it as
    an app page. TG15's journeys then cover the real pages with a seeded user.
    First load: 162.7 KB of the 220 KB app shell budget.

**TG11 `feat/stage1-onboarding`: the four onboarding steps**
- Needs: TG2, TG4, TG5, TG6, TG9.
- IDs: ONB-F-001 to ONB-F-006, ACAD-F-001, 5.2; D4.
- Files: `features/onboarding/` (the four steps with the 4-dot indicator, a hook that resumes from
  saved state, server actions calling `set_academic_context` and `complete_onboarding`,
  `queries.ts` through supabase-js and RLS, `schemas.ts`); the `/onboarding` route.
- Proof: component tests for each step's loading, empty, error and content states; Playwright for
  journey 1 (onboard, then reach Home) and a reload that resumes the same step; with the clock at
  `TEST_NOW` (15 Sep 2026), Semester I picks the July 2026 term.
- Built (PR for TG11):
  - `apps/web/src/features/onboarding/`: `queries.ts` reads the profile, active colleges and the
    chosen college's pack through supabase-js as the student (RLS) and works out the step from
    what is saved (D4, `onboardingStep`); a semester's term is the one whose dates contain today
    in the college's time zone, else the next (`termForSemester`). `server/steps.ts` and
    `server/actions.ts`: steps 1 and 2 call `set_academic_context`, the finish
    `complete_onboarding` and opens `/app?welcome=1`; a refused choice is SYS-900 and the page
    reloads its lists (a withdrawn pick then counts as none), a lost session goes to sign-in,
    anything else is reported as SYS-500. A throw (offline) shows SYS-900 without a reload.
    `schemas.ts` (zod/mini, strict, SEC-S-007) checks steps 1 and 2 in the browser, loaded after
    the page, and again in the actions.
  - The screens (`components/`): one at a time under the 4-dot indicator, focus on each new
    step's heading, Back to the step before (nothing changes until the student continues there).
    Step 3 ticks every course but project work, has a picker with "Not decided yet" per elective
    slot and "Add another subject"; core's `buildSubjectDrafts` checks the choices. Ticks not
    saved yet stay in `sessionStorage` for the tab, dropped where the pack no longer has them.
    `subject-store.ts` (its own chunk) saves the subjects through the sync engine and waits for
    the push, so `complete_onboarding` finds them; a try after a failure adds only new choices and
    removes unticked ones, and gives changes refused five times five more tries. A failed push
    shows SYNC-201, SYNC-202, SYNC-203 or SYNC-204. While the page loads, `loading.tsx` shows the
    skeleton after 150 ms and "Still loading" after 10 s (9.12), with CSS delays
    (`.reveal-after-150ms`, `.reveal-after-10s` in `globals.css`) and no JavaScript; a step stays
    busy while the page reloads for the next one.
  - ONB-F-004: class groups arrive in Stage 4, so step 4 says so and "Finish" completes
    onboarding. Stage 4 adds the join code and "Create a group for my class" there.
  - Proof: unit tests for the queries (every step, TEST_NOW picks the July 2026 term, a term no
    longer published goes back to step 2), the server steps, the subject store, and component
    tests for each step's content, loading, empty, pending and error states, Back and focus
    (also when an added subject comes and goes), the subjects' rules and ticks kept over a
    reload. The browser journey (sign up, onboard, Home, and a reload
    that resumes the same step) needs Supabase in the job, so it runs with TG15's journeys
    (listed there).
  - PERF-N-003: the onboarding page's server actions made Turbopack split a shared chunk, which
    put `/sign-up` at 150.0 of 150 KB. The warning and Google icons on public pages now come from
    `packages/ui/src/components/icons.tsx`, bold weight only (Phosphor's components ship all six):
    `/sign-up` 149.1 KB, `/onboarding` 148.1 KB.

**TG12 `feat/stage1-settings`: appearance, academics and account**
- Needs: TG6, TG7, TG10, TG11.
- IDs: SET-F-010, SET-F-030, ONB-F-006, AUTH-F-006; D3.
- Files: `/app/settings` with Appearance (Light, Dark, Match device; Apple, None; applied
  instantly, saved in `user_preferences`, a nonce'd pre-paint script so the page never flashes
  the wrong theme), Academics (change institution, programme or term with the onboarding steps;
  add, edit and archive subjects) and Account (sign out, and sign out everywhere, with the
  `SYNC-205` warning).
- Proof: Playwright switches theme and motion, reloads, and sees them kept; reduced motion
  defaults to None unless Apple was picked; Academics changes reach the server (moved to
  TG15, see part 2).
- Built in two PRs: part 1 is the settings list, Appearance and Account; part 2 is Academics.
  Part 1 as built:
  - `apps/web/src/features/settings/`: `/app/settings` lists the sections built so far; each
    section has its own page with a way back; sections still to come say so (9.12).
  - Appearance (`lib/appearance/`): a choice applies at once through a copy in localStorage
    (`attendo-appearance`) that the shell puts on `<html>` (`data-theme`, `data-motion`), then is
    saved to the `user_preferences` row through the sync engine and pushed by the running tab.
    The pre-paint script sets the copy on `<html>` before the first paint, in the app and auth
    layouts, with the request's nonce. The copy follows the row (Dexie's `liveQuery`, new
    `watchRow` in `packages/sync`), so a pull from another device or another tab updates it.
  - Motion (SET-F-030): 6.1 gives `motion_mode` the default `apple`, so the row can't tell Apple
    chosen from Apple by default. A device that asks for reduced motion shows None unless Apple was
    picked on that device (kept in the copy as `appleHere`); None picked anywhere wins everywhere.
    No schema change. `globals.css` lets `data-motion` decide the first paint's fade.
  - Account (AUTH-F-006, 4.4.9): "Signed in as", then sign out or sign out everywhere. A final
    push first; changes still waiting bring SYNC-205 with how many would be lost, and the student
    decides. Then sync stops in every tab of the user (a `sign-out` message on the sync channel;
    the other tabs load `/sign-in`), the device database is deleted while holding the sync lock,
    which is granted only once the running tab's engine has closed it, the server action ends the
    session, the appearance copy, the tab's sessionStorage and the query cache are cleared, and
    the browser loads `/sign-in` as a full page. The sign-out actions no longer redirect. If the server can't end it (SYS-500, or
    unreachable), sync starts again and the database fills from the server. Offline, sign-out
    says it needs a connection.
  - Proof: unit tests for the copy, the pre-paint script (run in jsdom, no characters React would
    escape), the row watcher, the save, the shell's attributes, the sync session (stop, sign-out
    across tabs), the forms and screens; `e2e/settings.spec.ts` on `/e2e/settings` (Playwright
    only, like `/e2e/shell`): Dark kept over a reload and set with the app's scripts blocked,
    Apple kept under reduced motion, the SYNC-205 warning then a database that is gone, and axe
    on each page in both themes. First load: `/app/settings/[section]` 167.4 KB of 220 KB.
  Part 2 as built:
  - `apps/web/src/features/academics/` (the module 4.5 lists for academics): Settings ›
    Academics shows the saved college, programme and semester (with the term's name), read as the
    student through RLS. "Change programme or semester" shows onboarding's step 2, which saves all
    three through `set_academic_context` at once (so the term is never cleared on the way); a
    session that ended comes back here after sign-in. With more than one college, "Change college"
    shows step 1, and only a different college is saved (saving the college alone clears the
    programme and term, and the semester step then follows). The steps are exported by
    `onboarding/index.ts` and take their own save, labels and an optional way back.
  - Subjects: the term's subjects are read from the device database (`watchRows`, new in
    `packages/sync`, by the `term_id` index). A term with none on the device or the server offers
    step 3's choices; one the server has but the device hasn't pulled yet shows loading. Each
    subject can be edited (name, code, type: core's `checkSubject`, the "Add another subject"
    checks with no code repeated in the term), archived (`archived_at`, its marks kept) and
    restored, and new ones added with the college's minimum as target and the colour the term
    uses least (`nextColorIndex`). Every change is a device write first (4.4.4,
    `lib/sync/device-write.ts`, now shared with the preferences), then the running tab pushes.
    Changing the semester archives nothing: each term keeps its own subjects until ACAD-F-002's
    move (Stage 3). Adding from the programme's courses comes with Stage 2's subject sheet.
  - Proof: unit tests for the rules, the watcher, the reads, the store and the screens (focus,
    announcements, the loading, empty and error states); `e2e/academics.spec.ts` on
    `/e2e/settings?section=academics` with made-up data: the choices saved and kept over a reload,
    add, edit, archive and restore from the keyboard with each change queued for the server, a
    semester change with no server (SYS-500), and axe in both themes. While the server reads, the
    section's heading shows and a delayed skeleton stands in (`AcademicsLoading` in a Suspense).
    "Academics changes reach the server" needs a signed-in user and a real Supabase, which this
    job doesn't have: it moves to TG15's journeys (builder's call, like TG11's reload), listed
    there under Files and Proof. First load: `/app/settings/[section]` 179.3 KB of 220 KB;
    `/onboarding` 149.8 KB of 150 KB (the shared steps now get a chunk of their own).

**TG13 `feat/stage1-public-site`: landing, public pages and the SEO set**
- Needs: Stage 0 TG10, TG11; TG9.
- IDs: PUB-F-001, PUB-F-002 (`/about`, `/privacy`, `/terms`, `/help`, 404, 500), PUB-N-001 to
  PUB-N-013, SEC-S-009 (the JSON-LD exception), 9.7.
- Files: `features/public-site/`; the pages; `public/og/*.png` (1200×630, one per page); the
  favicon set and `manifest.webmanifest`; `app/sitemap.ts` and `app/robots.ts`; `public/llms.txt`
  and `public/llms-full.txt` (from the help content); the JSON-LD component; `/help` with at
  least 12 questions and a search box; `/about` with a placeholder until the Owner's story
  arrives. The illustrated mascots stand in for screenshots until the end of Stage 2 (18).
- Proof: journey 15 (`@smoke`); a test that every public page has a unique title and a 120 to 160
  character description; Lighthouse on `/` meets PUB-N-013; axe; the page source has real HTML.
- Owner inputs (19.3): the About story and the grievance email.
- Built in two PRs (builder's call, like TG12): part 1 is the landing page, the 404 and 500, and
  the SEO set; part 2 is `/help` (12+ questions, the search box, FAQPage JSON-LD,
  `/llms-full.txt`) and `/about`. `/privacy` and `/terms` get their text with TG14's templates.
  Part 1 as built:
  - `apps/web/src/features/public-site/`: the landing page (hero with the one h1, how it works,
    five feature sections alternating sides, the privacy promise, a final call to action), the
    public header (the live-text wordmark) and footer (About, Privacy, Terms, Help, What's new;
    Status joins when the UptimeRobot page exists), the 404 (Phosphate, sad, Home and Help) and the
    public 500 (`(public)/error.tsx`, SYS-500; its words reach the client through a small context
    the public layout fills, since an error boundary can't read en.json).
  - The mascots are drawn as a static `Mascot` component in `packages/ui` (9.7: shapes, outline,
    eyes, three mouths, their colours as tokens); they stand in for screenshots until Stage 2,
    which adds the idle animation and the moods' rules.
  - The SEO set: `publicPageMetadata` gives each page its title (`%s · Attendo`), description,
    canonical, Open Graph and Twitter tags; `metadataBase` is `SITE_URL` (`lib/site-url.ts`:
    `NEXT_PUBLIC_SITE_URL`, else Vercel's production host, else localhost). `/` carries one JSON-LD
    @graph (WebSite, Organization, SoftwareApplication) through `JsonLd`, the one reviewed
    `dangerouslySetInnerHTML` (every `<` escaped). `sitemap.ts`, `robots.ts`, `manifest.ts` and
    `/llms.txt` as a static route handler built from the same page list and en.json (rather than
    hand-kept files in `public/`, so they never drift).
  - Icons and share images: `scripts/brand-images.mjs` draws `icon.svg` (Pentose's face on the
    brand colour), `favicon.ico`, `apple-icon.png`, the 192, 512 and maskable icons and one 1200 by
    630 PNG per public page with Playwright's Chromium; the files are committed.
  - Proof: unit tests (metadata for every public page, JSON-LD and its escaping, llms.txt, robots,
    sitemap, manifest, the landing page, 404 and 500, the site address, the image script);
    `e2e/public.spec.ts` (journey 15) and the smoke set's axe and console checks on every open page;
    Lighthouse on `next start`: 100 in all four categories on `/`. `lighthouserc.cjs` now fails
    below 100 in Accessibility, Best Practices and SEO on `/`; on previews it sends
    `x-vercel-skip-toolbar` and skips "is crawlable" (Vercel marks previews noindex). First load:
    `/` 143.8 KB of 150 KB.
  - For part 2: `/offline` and `/help/errors/[code]` still carry the site-wide description;
    give the error pages their own and mark `/offline` noindex. A root `global-error.tsx` with
    SYS-500 would cover an error in a layout itself (today Next's default page).
  Part 2 as built:
  - `/help`: 19 questions in five topics (getting started, attendance, class groups, offline and
    install, data and privacy), written from 8.1, 8.2, 8.4, 8.6, 8.7, 8.12 and 8.13 and kept in
    en.json (`publicSite.help.topics`, read by `help-content.ts`); a search box (`HelpCenter`,
    the page's one client component: every word must match, case, accents and apostrophes
    folded, a status line counts the matches); every error code in use with its message, each
    linking to its page; FAQPage JSON-LD through `JsonLd`. First load 146.0 KB of 150 KB.
  - `/llms-full.txt`: `/llms.txt`'s lines plus the questions by topic and the error codes, from
    the same content; `/llms.txt` points to it under "Optional".
  - `/about`: what Attendo is, who it's for, its promise and what it isn't (spec 1), with a
    section that says the story is coming until the Owner's copy arrives (19.3).
  - `/help/errors/<CODE>`: one page per code in en.json's `errors`, built at build time
    (`dynamicParams` off, so any other code is a 404), with its message, its own title,
    description and canonical; what happened and what to do arrive with TG16. `/offline` is
    noindex.
  - Left out: the root `global-error.tsx`. It renders outside every layout, so its words could
    only come from shipping en.json to the browser; an error in the root layout keeps Next's
    page until Stage 10's polish.
  - Proof: unit tests (the questions and their anchors, the search, the FAQPage, llms-full.txt,
    the about page, every error page's metadata and the 404 for an unknown code) and journey 15's
    new checks (the search on a real page, the FAQPage, an error page, `/offline` noindex);
    Lighthouse on `next start`: 100 in all four categories on `/help` and `/about`.

**TG14 `docs/stage1-legal`: privacy policy and terms templates**
- IDs: PRV-P-001 to PRV-P-010 (their text), PUB-F-002, AUTH-F-002 (`terms_version`); D8.
- Files: `docs/legal/privacy.md` (what is collected and why, the processors and their regions,
  every cookie, DPDP rights, retention, the 18+ rule, the grievance contact), `docs/legal/terms.md`,
  `docs/legal/CHANGELOG.md` (each version's date becomes `terms_version`).
- Proof: the Owner reviews them in the UAT (0.5) before production.
- As built (17 Dec 2026):
  - `docs/legal/privacy.md` covers the whole product as specified, each part "when you use it":
    who runs Attendo, what is collected and why, who can see what (friends, groups, teachers'
    totals, staff), each service with its region (GitHub keeps the encrypted backups, Gmail a copy
    of each email sent), every auth cookie and device storage, every retention period, the DPDP
    rights (90 days at most, nomination, the Board), the 18+ rule, security and breaches, changes,
    and the grievance contact (its email is the Owner's, 19.3). Until Stage 8 puts export and
    deletion in Settings, a request by email gets a deletion, never a copy made by staff
    (DATA-F-004, 7). Neither document names the Owner beyond "its owner".
    `docs/legal/terms.md`: what Attendo is (not the official record), who may use it, content,
    fair use, class groups, staff action, ending an account, no guarantees, changes, Indian law.
  - The pages render the files at build time (`public-site/legal-document.ts`), with no Markdown
    dependency (3.3): one title, `##` and `###` headings with anchors, paragraphs, `- ` lists,
    bold, code and links to a page, `https:` or `mailto:`. Anything else stops the build: a
    table, a numbered or nested list, a rule, HTML or an entity, underscores or strikes, a
    `//host` link, an em dash, nested formatting. React renders the blocks as elements, so no
    HTML is injected.
  - `TERMS_VERSION` is `2026-12-17`, the newest heading of `docs/legal/CHANGELOG.md`; a test keeps
    them equal. The page shows it as "Last updated 17 Dec 2026", through `lib/dates.ts`, which
    the auth screens' AUTH-109 date now shares.
  - Proof: `legal-document.test.ts` (the parser, its refusals, each PRV-P rule covered in the
    text, the version), `lib/supabase/server.test.ts` (sign-in, email sign-up and a password reset
    set only the cookies the policy names: since @supabase/ssr 0.12 a PKCE step writes three),
    `legal-pages.test.tsx`, journey 15's page-source check.
  - Help's two data answers now say Settings › Data arrives later and what to do until then.

**TG15 `ci/stage1-release`: journeys, Lighthouse and the Release workflow**
- Needs: TG8, TG11, TG13; Stage 0 TG13, TG14.
- IDs: 14.2 journeys 1 and 15, 14.3, 14.1 Visual, PUB-N-013, PERF-N-002, 15.7; Stage 0 clarifications
  e, f; D5.
- Files:
  - `scripts/seed-test-users.ts`: the 14.3 users with confirmed emails through the admin API. It
    refuses to run unless the target is local or staging (SEC-S-020);
  - journey 1 reads the verification mail from Mailpit, then onboards (with a reload on step 3
    that resumes there, carried from TG11) and reaches Home with the welcome card; journey 15;
  - the app shell's checks on the real `/app` pages with a seeded user (TG10 runs them on
    `/e2e/shell`);
  - Settings › Academics with a seeded user, carried from TG12: change the semester, add, edit and
    archive a subject, reload, and see each change read back from the server;
  - Lighthouse CI adds `/app` with a seeded user on the preview;
  - `.github/workflows/release.yml` with the 15.7 steps, which applies the seed after the
    production migrations (D5), and a dry-run input that stops before any production change;
  - the 14.1 Visual baselines, carried from TG9: the story checks run in the Playwright container
    image in CI, and `toHaveScreenshot` compares each story state with a committed baseline.
- Proof: green CI runs and a dry run of the Release workflow; the Academics journey sees its
  changes read back from the server (TG12's proof).
- Built in parts. Part 1 is the Release workflow (`release.yml`, `scripts/release.mjs`, the
  migrate action that staging shares). Each run first runs `nightly.yml` on its commit (the full
  Playwright set, Lighthouse and the audits, 14.1 and 15.4), dry runs too. ADR-0031 records two
  steps that differ from 15.7: `changeset version` runs in a version PR before the workflow, and
  source maps wait for the Owner's Sentry token. Part 2, the test users and the journeys, as
  built:
  - CI's web job and the nightly e2e job start the local stack with
    `.github/actions/local-supabase` (no Storage, Realtime, Studio, Functions or logs; a fresh
    `supabase start` applies the migrations and the seed), build with its address and publishable
    key, and seed the users. Auth there confirms emails and accepts the Playwright server's
    address for its links, as both hosted projects do.
  - The `setup` project signs a seeded student in once (`signed-in.setup.ts`): the shell's checks
    and axe on every `/app` page in both themes run as that student, so `/e2e/shell` is gone.
    student6 is seeded without consent, so `/welcome` gets its axe run too (TG8's carried
    check), and journey 1 runs axe on `/onboarding`. Each Playwright project's academics journey
    has a student of its own.
  - Found by the academics journey: a server action's `redirect()` to a page the proxy redirects
    (a student not yet onboarded sent to `/app`) showed the proxy's target under the action's
    address, because Next.js 16.5.1 renders the target within the action's request. Sign-in and
    the password reset now pick the final page with the proxy's rules (`landingFor` in
    `apps/web/src/lib/routing/access.ts`).
  - The 14.1 Visual baselines, carried from TG9: `packages/ui/e2e/in-container.mjs` runs the
    story checks in Playwright's container image for the pinned version (by digest), CI calls it
    (`test:visual`), and each story's screenshot in both themes is compared with a baseline in
    `packages/ui/e2e/__screenshots__/` (112 images, 1.6 MB), taken before axe so the 5-second
    toasts are still up. `test:stories` runs the rest where Docker isn't available.
  - The test-user script reads `SUPABASE_SERVICE_ROLE_KEY`, the one file outside
    `src/server/internal/` that SEC-S-011's Semgrep rule allows (your choice, 17 Dec 2026).
- Part 3, as built: Lighthouse on `/app` (PERF-N-002) as a seeded student, in the nightly
  Lighthouse job on its own local stack. `scripts/lighthouse-signed-in.mjs` starts Chrome on a
  debugging port with the session `signed-in.setup.ts` saved, and `lhci collect` measures `/app`
  there (`LHCI_SIGNED_IN_PORT` in `lighthouserc.cjs`); a run that ends on another page fails it.
  It showed the shell's tab fade (MOT-U-002) also running on the first page of a visit, which held
  back the largest paint (82 to 88); the fade now follows a tab switch only (93 to 97 locally).
  The preview can't sign anyone in until staging has its migrations (the database password, an
  Owner step). The release's step 7 also runs the smoke set's read-only public-page checks
  against production (15.7; tagged `@production`, with `E2E_BASE_URL` naming the site), beside
  the health and header checks.

**TG16 `docs/stage1-close`: evidence, traceability, threat model, release**
- `docs/stages/stage-01-evidence.md`, the Stage 1 rows of `docs/traceability.md`, the threat
  model for auth, onboarding, sync and the public site (with the D2 limit),
  `docs/error-codes.md` and the help pages for the codes in use, `/changelog` from
  `apps/web/CHANGELOG.md` newest first (PUB-F-002, 15.7 step 9), the version PR that makes 0.1.0
  (ADR-0031), STATUS.md.
- UAT (you): sign up with Google and with email, onboard, switch theme and motion (you approved
  the legal templates as written on 17 Dec 2026). On "accepted": run the Release workflow for
  0.1.0, then run the securityheaders.com scan on production (Stage 0 D6).
- As built (17 to 23 Dec 2026): part 1 (#68) shows `/changelog` from `apps/web/CHANGELOG.md`
  (`public-site/changelog.ts`, the legal pages' Markdown subset and line rules) and gives every
  `/help/errors/<CODE>` page what happened and what to do, with `docs/error-codes.md` kept equal
  to the messages by `errors.test.ts`. The version PR (#69) used up the twelve changesets: the app
  is 0.1.0, with first-release notes edited by hand (ADR-0031). Part 2 writes
  `stage-01-evidence.md` and the threat model's Stage 1 tables. The UAT runs on staging, which got
  a stable address and a Turnstile widget of its own (ADR-0033), since the preview alias of `main`
  answers 404. The Stage 1 rows of `docs/traceability.md` were kept current by each task group;
  part 2 added only AUTH-F-007, a manual check (53 Stage 1 rows of the table's 86; the evidence
  lists the 7 IDs the plan only mentions). The UAT's first sign-ups led to a pull request of
  fixes: TG7's recommended email templates (`supabase/templates/`), whose link comes from
  `{{ .RedirectTo }}` rather than `{{ .SiteURL }}`, so a preview's or a local run's email leads
  back to it, and on `/verify-email` the spam folder and a new sign-up.

---

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journeys 1 and 15 pass | TG15, building on TG8, TG11 and TG13 |
| Lighthouse on `/` meets PUB-N-013 | TG13, then TG15 in CI |
| pgTAP covers profiles and academics RLS | TG4 and TG5 |
| UAT: sign up with Google and email, onboard, switch theme and motion | TG16 |

## Risks

- **Stage 0 interfaces.** Stage 1 was written against the names in the Stage 0 plan:
  `has_platform_role`, `set_updated_at`, `set_sync_seq`, `sync_seq_global`, the ID helpers and
  `TEST_NOW` in `packages/core`, `resolveMotionMode`, `src/lib/env.ts`, `src/lib/supabase/*` and
  the proxy's redirects. Stage 0 has merged; each task group checks the merged names before it
  starts and adapts.
- **Parallel stages touch the same files.** The Stage 2 to 8 pull requests also add files to
  `packages/core`; type names already match the Stage 3 PR (clarification l). The Stage 0 `.mjs`
  checks stay in the root `test:tooling` command; `@attendo/scripts` tests only its TypeScript.
- **Gmail sending limits** (about 500 a day) are far above one batch's sign-ups. Supabase's email
  rate limit must be raised once custom SMTP is on (TG7 Owner step), or verification mails stall.
- **Lighthouse 95 on `/`** with the display font and the mascot art. Fonts are subset and
  preloaded; images are sized and lazy below the fold. If the score can't be reached, I stop and
  ask with the report (0.5).
- **No local Supabase on the Owner's PC.** Free disk on that PC is low, so pgTAP and the journeys
  run in CI; the cloud thread runs them in its own container.

## Verification

- Every PR: the 15.5 gates pass locally, then in CI; the reviewer pass is clean.
- End of stage: on a fresh clone, `pnpm install --frozen-lockfile`, `pnpm lint`,
  `pnpm typecheck`, `pnpm test`, `supabase start`, `supabase db reset` (the seed loads),
  `supabase test db`, `pnpm build`, then the Playwright smoke set with journeys 1 and 15. After
  that, the preview Lighthouse run is green and a Release dry run passes.
