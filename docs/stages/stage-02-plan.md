# Stage 2 plan: Attendance core (release 0.2.0)

- Status: Drafted on 10 Dec 2026. The Owner asked on 10 Dec to build every stage in parallel and to
  decide everything without approval requests (exam week). Under spec 0.1 that instruction comes
  before 0.2.3 and 0.2.8, so decisions D1 to D8 are taken as recommended and the Owner can overturn
  any of them at UAT.
- Built in parallel with Stages 0 and 1. Only pure code (TG2 to TG4) can land before they merge;
  every other task group names the earlier work it waits for.
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 2 gives students the reason they install Attendo: marking attendance per subject, seeing the
75% rule worked out for them, and having it all work offline. It delivers:
- the 5.1, 5.2 and 5.3 rules with their vectors;
- `attendance_marks` and its sync;
- marking (ATT-F-010, 011, 012), swipe mode (ATT-F-020) and undo (ATT-F-030);
- the subject page (without syllabus and grades);
- Home v1 (greeting, attendance card, mascot line);
- the Pentose and Phosphate mascots with idle animation;
- the Classes empty states;
- the sync status chip;
- the PWA install and app shell precache.

Sources read: spec 0, 4.1 to 4.8, 5.1 to 5.5, 6.0, 6.4, 6.7, 6.8, 8.3, 8.4, 9.2 (status meaning),
9.6, 9.7, 9.8, 9.12, 13.1, 13.4, 14.1 to 14.3, 17, 18 (Stages 0 to 3); the Stage 0 plan; STATUS.md.

---

## Decisions (taken as recommended, see the status line)

**D1. Where the pure interaction rules live** (swipe commit, undo history, marking transitions)
1. **`packages/core`. Taken.** They're pure, they hold product rules (thresholds, 50 entries,
   what a re-tap does), and core's 95% gate tests them without a DOM. The feature hooks only read
   pointer values and call them.
2. In `features/attendance/hooks`, under the 70% feature gate.

**D2. Server checks on marks in `sync_push`** (4.4.5 checks only the owner)
1. **Reject, with the op's code, a mark dated after the institution's local today plus one day
   (ATT-301), a mark on an archived or foreign subject (ATT-302, SYNC-203), and a cancelled mark
   with 2 sessions (a table check). Taken.** The client already blocks these; the server check
   keeps a modified client or a wrong device clock from writing them. The one day of slack covers
   device clocks and the midnight boundary.
2. Client checks only.

**D3. The mascot line on Home** (Stage 2 lists it; Stage 3 lists "the mascot lines" and owns 5.5)
1. **Stage 2 ships the slot above the cards (HOME-F-003) with the weekend line, which needs only
   the institution's `weekend_days`. Stage 3 adds the event lines and their priority. Taken.** No
   duplicated 5.5 code between the two stage branches.
2. Stage 2 builds all of 5.5's mascot line now.

**D4. "Today's status" on the attendance card** ("3 classes today, 1 marked" needs the timetable)
1. **Hidden until Stage 3 brings the timetable and holidays. Taken.** A count of all subjects isn't
   "classes today", and a wrong number is worse than none.
2. Show "N of M subjects marked today" in Stage 2.

**D5. "N subjects below 75%" when subjects have different targets** (ACAD-F-001: no hard-coded 75)
1. **The number is the subjects' shared target; when targets differ, "N subjects below target".
   Taken.** The 9.2 labels ("Close to 75%", "Below 75%") already use each subject's own target.
2. Always the institution's `min_attendance_percent`.

**D6. Order of subjects before timetables exist** (8.4 orders by today's classes, Stage 3)
1. **By short name, A to Z, in list mode and in the swipe stack; no "Not on today's timetable"
   fold until Stage 3. Taken.**
2. By creation time.

**D7. App icons for the manifest** (DS-F-001: 192, 512 and 512 maskable PNGs)
1. **Rendered once from the SVG by `scripts/render-icons.mjs` with Playwright's Chromium (already
   approved), and committed. Taken.** No new dependency. If Stage 1 already ships them, reused.
2. Add `sharp` (not in 3.3, needs an ADR).

**D8. An install entry point** (spec 2: "installable as a PWA"; no install screen specified)
1. **An "Install app" item in the avatar menu, shown only after the browser fires
   `beforeinstallprompt` (Chromium). Taken.** iPhone install guidance comes with notifications
   (Stage 5, NTF-603).
2. Rely on the browser's own install button only.

### Spec clarifications (taken along with the decisions)

- a. ATT-F-012: days before the term start are read-only like future days, with the hint "This day
  is before the term started". A subject without a term has no lower bound.
- b. 5.1 "×2" carries over when switching between present and absent; "No class" always stores 1,
  and leaving it starts again at 1.
- c. 5.1 target 0 (allowed by the formulas, not by the 1 to 100 column) gives "Can miss any class".
- d. 5.2: a word's initial is its first letter or digit, so "C++ Programming" is "CP" and "(Lab)"
  counts as the word lab. If every word is dropped, the one-word rule applies to the first word.
  `isLab` also counts the subject's own type `lab` for subjects without a course.
- e. 5.2 and 5.3 count characters as a reader sees them (grapheme clusters), so names in Indian
  scripts are cut whole.
- f. 9.2 and 9.7: "within 5 points" includes exactly 5 (80% at a 75% target is "close"). A subject
  with nothing held is on track. Pentose with no active subjects is neutral. Phosphate looks at the
  subjects marked on the selected day, in any status.
- g. ATT-F-020: when both the drag and the projected end pass the threshold in different
  directions, the projected end wins (a flick carries intent). The axis with more progress towards
  its threshold decides the direction. Arrow keys with Ctrl or ⌘ do nothing.
- h. Day strip range (5.5) before Stage 3: `classesStart` is the term's `starts_on` and
  `semesterEnd` its `ends_on`. In the seed they equal the calendar's classes start and last exam.
  The tints and event dots are Stage 3 (its scope lists "the day strip tints").
- i. The outlook's percent ("ends at Y%") is shown at one decimal, rounded down (it's below
  target).
- j. Background Sync (4.4.7): the service worker's `attendo-sync` handler asks an open app window to
  sync. With no window open, sync runs at the next open (4.8 allows this), so the worker never
  holds the user's session.

---

## Delivery

Each task group is one PR (15.2), about 400 changed lines excluding tests and generated files, with
the 15.5 gates run locally and a reviewer pass. The PRs stay open: the Owner's 10 Dec instruction is
that the coordinator merges every stage in order once Stages 0 and 1 are in.

This plan was written from a cloud thread that can push one branch only, so TG1 to TG4 travel as
four commits in one PR. The integration pass can merge it whole or split it by commit. Its
`packages/core` scaffold (`package.json`, `tsconfig.json`, `eslint.config.js`,
`vitest.config.js`) duplicates Stage 0 TG6: on rebase, keep TG6's files and add these exports to
TG6's `index.ts`.

## Task groups

**TG1 `docs/stage2-plan`: save the plan** (done in this PR)
- Files: this plan; the Stage 2 row in `STATUS.md`; CLAUDE.md map rows.
- Proof: docs only.

**TG2 `feat/stage2-core-attendance`: 5.1 formulas, display and marking rules** (done in this PR)
- IDs: 5.1, ATT-F-010, ATT-F-011, ATT-F-012, PERF-N-016, 9.2 (status meaning).
- Files in `packages/core/src/attendance/`:
  - `summary.ts`: tally, percent, isOnTrack, classesCanSkip, classesNeeded, lecturesLeft,
    mustAttend, courseSkipsLeft, bestFinalPercent, overallPercent, `EPSILON`;
  - `display.ts`: `displayPercent` (half-up on track, down below), `statusLine` and
    `courseOutlook` as structured values for ICU messages (4.7), `attendanceTone`;
  - `marking.ts`: `tapStatus`, `toggleDouble`, `markBlock` (ATT-301, ATT-302);
  - `memo.ts`: a memo keyed by data version (PERF-N-016).
- Proof: every 5.1 vector verbatim, the display examples verbatim, and floating-point cases that
  fail without `EPSILON` (for example 7 of 7 at a 7% target can skip 93, not 92).

**TG3 `feat/stage2-core-people`: short names, nickname, greeting, moods** (done in this PR)
- IDs: 5.2, 5.3, HOME-F-001, 9.7 (moods); clarifications d, e, f.
- Files: `src/academics/short-name.ts`, `src/settings/nickname.ts`, `src/home/greeting.ts`,
  `src/mascots/mood.ts`, `src/dates/local.ts` (today and wall-clock time in the institution's time
  zone through `Intl`, no new dependency), `src/text/graphemes.ts`.
- Proof: the 5.2 and 5.3 vectors verbatim; greeting boundaries at 05:00, 12:00, 17:00 and 22:00;
  the 14.3 clock in Asia/Kolkata against UTC.

**TG4 `feat/stage2-core-interaction`: undo and swipe rules** (done in this PR)
- IDs: ATT-F-020, ATT-F-030; clarification g.
- Files: `src/attendance/undo.ts` (50 entries, oldest dropped, never mutated),
  `src/attendance/swipe.ts` (28% and 20% thresholds, projection with 0.15 s, stamp preview,
  keyboard map).
- Proof: threshold edges at exactly 28% and 20%, flick and flick-back cases, the 50-entry cap, and
  undo returning the original date.

**TG5 `feat/stage2-db-marks`: `attendance_marks` table, RLS and sync RPCs**
- Waits for: Stage 0 TG9 (base migration, `mark_status`, triggers, pgTAP harness) and Stage 1
  (`subjects`, `sync_push`, `sync_pull`, `sync_applied_ops`).
- IDs: 6.4, 6.7, 6.8, 4.4.3, 4.4.5, 4.4.6, SEC-S-003, SEC-S-004; D2.
- Files:
  - a new migration: the 6.4 columns plus 4.4.2; `subject_id` references `subjects` on delete
    cascade; `check (sessions in (1, 2))` and `check (status <> 'cancelled' or sessions = 1)`; the
    unique partial index `(user_id, subject_id, date) where deleted_at is null` and
    `(user_id, sync_seq)`; the `updated_at` and `sync_seq` triggers; RLS with a select policy on
    `user_id = auth.uid()` and no write policies; explicit grants;
  - `sync_push` and `sync_pull` taught the new table, following Stage 1's per-table pattern, with
    the D2 checks returning `rejected` and the code.
- Proof (pgTAP): owner reads own marks, another user and anon read nothing, direct insert or update
  is denied; push is idempotent; last writer wins and stale ops report `stale`; a foreign
  `user_id` or subject is rejected with SYNC-203; ATT-301 and ATT-302 rejections; clear then
  re-mark keeps the same v5 id with `deleted_at` back to null; pull pages by cursor and includes
  deleted rows; the RLS coverage check still passes.

**TG6 `feat/stage2-sync-marks`: marks in the offline engine and the status chip state**
- Waits for: Stage 1 `packages/sync` and `packages/db`; Stage 0 TG6 (`attendanceMarkId`, v5).
- IDs: 4.4.1 to 4.4.8, ATT-F-010, PERF-N-016, HOME-U-001.
- Files:
  - `packages/db`: the `attendance_marks` Zod schema, shared by client and server (14.1 contract);
  - `packages/sync`:
    - the Dexie `attendance_marks` store (indexes `[subject_id+date]`, `date`, `sync_seq`);
    - `setMark(subjectId, date, mark | null)`: computes the v5 id, upserts or soft-deletes,
      appends the outbox entry, schedules the push, and returns the previous mark for undo;
    - live queries: marks for a date, marks for a subject (newest first, 50 per page, PERF-N-009),
      and per-subject summaries through the core memo, keyed by each subject's latest
      `client_updated_at`;
    - `syncChipState({ online, pushing, pending, dead })`: problem, then saving, then offline with
      pending entries, else saved (4.4.8).
- Proof (Vitest with `fake-indexeddb`, 90% gate): re-marking a cleared day reuses the same id;
  undo restores through the same path; a pull doesn't overwrite a newer pending local mark; two
  "devices" (two databases) marking offline converge to one row; every chip state.

**TG7 `feat/stage2-ui-mascots`: Pentose, Phosphate and the components Classes needs**
- Waits for: Stage 0 TG7 and TG8 (tokens, motion registry, Storybook); Stage 1's components.
- IDs: 9.7, 9.12, 13.4, MOT-U-001 to MOT-U-011 (as they apply), SET-F-030.
- Files in `packages/ui`:
  - `src/mascots/`: `Mascot` (`kind`, `mood`, `size`), Pentose (rounded pentagon, `--brand`) and
    Phosphate (circle on two legs, `#3987e5` / `#5a9bea`); inline SVG, viewBox 120×120, 4 px
    `--ink` outline, eyes, mouth by mood, ellipse shadow; `aria-hidden` (the mood is always also
    in text);
  - idle loops as CSS keyframes on `transform` only (hop 6% with 3% squash, 1.8 s; sway ±6°
    around the feet, 3.2 s; breathing 1 ± 0.01, 1.8 s). They're not interactive, so MOT-U-009
    doesn't apply, and CSS runs on the compositor. Paused with `animation-play-state` when an
    IntersectionObserver says off-screen or the tab is hidden; static in None mode and with reduced
    motion;
  - `EmptyState`, `SegmentedControl`, `Chip`, `Toast` setup, `ProgressBar` and `Skeleton` (9.6),
    each only if Stage 1 hasn't built it.
- Proof: Testing Library (mood paths, paused and static states), Storybook stories for every
  mascot, mood and motion mode, Playwright screenshots of the stories, 80% gate.

**TG8 `feat/stage2-classes-list`: Classes screen, list mode**
- Waits for: Stage 1 app shell and onboarding (subjects exist); TG6; TG7.
- IDs: 8.4 (header, day strip, list mode), ATT-F-010, ATT-F-011, ATT-F-012, ATT-F-030 (toast),
  9.12 (Classes empty), PERF-N-004, A11Y-N-001; D6; clarifications a, h.
- Files: `apps/web/src/features/attendance/` (`components/`, `hooks/`, `queries.ts`,
  `schemas.ts`, `index.ts`) and `app/(app)/app/classes/page.tsx`:
  - header: "Classes", calendar button, the selected-date pill (highlighted on today); the date
    lives in the URL (`?date=`) so reloads and links keep it;
  - day strip: weekday initials and date, a dot on marked days, the selected day as a filled
    capsule, `aria-current="date"` on today; centred on the selected day; cells use
    `content-visibility: auto`;
  - list rows: short name, full name, percent with the 9.2 tone (colour, icon and label), status
    line, the three segments as `aria-pressed` buttons (a re-tap clears), and ×2 disabled per
    ATT-F-011; future and pre-term days read-only with their hint;
  - the undo history from core, shared with swipe mode; the toast "Marked DSA present · Undo" for
    5 seconds;
  - Phosphate with the day's mood; the "No subjects yet" empty state;
  - mode switch (List, Swipe) kept in the URL (`?mode=`).
- Messages (`messages/en.json`): `attendance.status.*` ("Can miss {count}", "Don't miss the next
  class", "Can miss any class", "Attend the next {count}", "Target can't be reached"),
  `attendance.tone.*` ("On track", "Close to {target}%", "Below {target}%"), `attendance.mark.*`,
  `attendance.hint.future` ("You can mark this day when it comes"), `attendance.hint.beforeTerm`,
  `attendance.toast.marked`, `classes.empty.*`, and `errors.ATT-301`, `errors.ATT-302`.
- Proof: hook tests (70% gate); Playwright journey 2 (`@smoke`); axe on the page in both themes.

**TG9 `feat/stage2-classes-swipe`: swipe mode**
- Waits for: TG8.
- IDs: ATT-F-020, ATT-U-021, ATT-F-030, MOT-U-002 to MOT-U-006, MOT-U-009, 13.4.
- Files: `features/attendance/components/swipe-stack.tsx` and its hook:
  - Motion values for x and y (no React state per frame); rotation follows x up to 14° at the edge,
    with a 2° tilt against the drag for the first 8 px; the card flies off along an arc with the
    `release` spring started at the gesture's velocity; the next card scales from 0.92 with
    `settle`;
  - the stamp fades in with `swipePreview`; release decides with `swipeCommit`;
  - five round buttons (Undo, Absent, No class, Present, ×2) and the keyboard map;
  - card height from CSS (`100dvh` minus header, buttons, navigation and safe area) so the buttons
    always sit above the navigation (ATT-U-021);
  - "All caught up!" with happy Phosphate; None mode commits instantly with no fly-off.
- Proof: Playwright journey 3 (drag and keyboard, undo across modes); the 8.4 acceptance "marked
  present in list mode, then Undo in Swipe brings DSA back to the stack".

**TG10 `feat/stage2-subject-page`: subject page and adding subjects**
- Waits for: TG8.
- IDs: 8.4 (subject page, add subject), 5.1 (outlook), PERF-N-009, MOT-U-010.
- Files: `app/(app)/app/classes/[subjectId]/page.tsx` and feature components:
  - large percent (one decimal), status line, outlook, present, absent, held and target, and a
    `ProgressBar` with the target marker;
  - mark history newest first, 50 per page, each row editable with the same segments;
  - settings (react-hook-form and Zod: name ≤ 80, code ≤ 12, target 1 to 100, lecture hours,
    credits, colour 0 to 7, archive and restore);
  - the "Add subject" sheet (name, code, type, target, lecture hours, credits) and "Add from my
    programme's courses" (courses not yet added; reuses Stage 1's onboarding form if it exists);
  - the row-to-header view transition where supported, a cross-fade otherwise.
- Proof: form schema tests; Playwright edits a past mark and archives a subject (ATT-302 on the
  next mark attempt).

**TG11 `feat/stage2-home-v1`: Home header, attendance card, sync chip**
- Waits for: TG6, TG7; Stage 1 app shell.
- IDs: HOME-F-001, HOME-F-002 (attendance card), HOME-F-003, HOME-U-001, PERF-N-005, 4.4.8; D3,
  D4, D5.
- Files: `features/home/` and `app/(app)/app/page.tsx`:
  - header: greeting with the nickname, the date (`EEE, d MMM`), the sync chip, a notifications
    button (its unread dot comes with Stage 5), and the avatar menu (Groups, Calendar, Timetable,
    Friends, Settings, Sign out, and D8's "Install app");
  - the mascot line slot (D3);
  - the attendance card: overall percent (large, tabular), Pentose with its mood, the on-track or
    below line (D5), lectures left across courses (hidden when no subject has lecture hours);
  - cards ordered by `home_layout.order`, skipping `hidden`;
  - local data first with no spinner; skeletons only when local data is empty after sign-in, after
    150 ms, with "Still loading. Check your connection." after 10 seconds.
- Messages: `home.greeting.*` ("Good morning, {name}" and so on), `home.attendance.*`,
  `sync.chip.*` ("Saved", "Saving…", "Offline, changes saved on this device", "Sync problem
  (SYNC-204)").
- Proof: component tests for each chip state and the D5 copy; Playwright measures first content
  under 1 second from local data on a warm start.

**TG12 `feat/stage2-pwa`: service worker, manifest, install**
- Waits for: Stage 0 TG10 and TG11 (app, CSP); DS-F-001 icons (Stage 1, or D7).
- IDs: 4.8, 4.4.7 (Background Sync), PERF-N-008, SEC-S-028; D7, D8; clarification j.
- Files:
  - `@serwist/next` and `serwist` (3.3, pinned at install, ADR-0021 updated). If the pinned version
    can't build with Turbopack, `next build --webpack`, recorded in ADR-0021 (spec 3.1);
  - `apps/web/src/sw/sw.ts`: precache the build's static assets and `/offline`; `/app` navigations
    network first with a 3-second timeout, then the cached page, then `/offline`; public pages
    stale-while-revalidate; `/api/*`, `/auth/*`, `/console/*` and every Supabase request never
    cached; the `attendo-sync` handler (clarification j);
  - `app/manifest.ts`: `display: standalone`, `start_url: /app`, `scope: /`, the 9.2 theme
    colours, the D7 icons; the `/offline` page;
  - the update toast "A new version is ready · Reload", never reloading by itself;
  - the CSP gains `worker-src 'self'` and `manifest-src 'self'`.
- Proof: unit test of the cache rules (which URLs are never cached); Playwright: the worker
  controls `/app`, an offline reload of `/app/classes` works, an uncached route shows `/offline`,
  the update toast appears through a test hook.

**TG13 `test/stage2-e2e`: journeys, offline on two engines, Lighthouse**
- Waits for: TG8 to TG12.
- IDs: 14.2 journeys 2, 3 and 4; 4.4.10 (offline test); A11Y-N-001; PERF-N-002; Stage 0
  clarification e (`/app` joins Lighthouse CI, seeded).
- Files: `apps/web/e2e/attendance.spec.ts`, `swipe.spec.ts`, `offline.spec.ts`; a seeded
  `student1@example.com` with the Semester I subjects and a week of marks; the 14.3 clock through
  Playwright's clock API.
- The offline test: go offline, mark 3 subjects, reload, see them; go online; a second browser
  context signed in as the same user sees them within 60 seconds; the server has them. It runs on
  Chromium and WebKit on every PR that touches attendance or sync, and on the mobile viewports
  nightly.
- Proof: the runs themselves, linked in the evidence file.

**TG14 `docs/stage2-close`: evidence, release, UAT**
- `docs/stages/stage-02-evidence.md` (CI links, coverage reports, E2E and offline runs on both
  engines, Lighthouse JSON for `/app`, screenshots); `docs/traceability.md` rows for every Stage 2
  ID; a changeset for 0.2.0; the real landing screenshots swapped in (Stage 1 task 7).
- UAT (Owner): mark a week of attendance on a phone and a laptop, offline and online, and see both
  agree; switch motion to None and see static mascots; install the app on the phone.
- On "accepted": release 0.2.0 (15.7) and STATUS.md shows Stage 2 done.

---

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journeys 2, 3 and 4 pass | TG13 (journey 2 from TG8, 3 from TG9) |
| The offline test passes on Chromium and WebKit | TG13 |
| The core coverage gate passes | TG2 to TG4 now (100% lines, 98% branches), then every PR |
| UAT: a week marked on a phone and a laptop, offline and online, both agree | TG14 |

## Risks

- **Parallel build.** Stages 0 and 1 aren't merged, so TG5 to TG13 can't start, and TG2 to TG4
  carry a scaffold that TG6 will replace. Interfaces assumed from the Stage 0 plan:
  `attendanceMarkId(userId, subjectId, date)` in `packages/core/ids.ts`, the `Clock` and
  `TEST_NOW`, `MotionMode` and `resolveMotionMode`, the base migration's triggers and enums.
- **Serwist and Turbopack.** If `@serwist/next` 9 can't build with Turbopack, the build uses
  webpack (spec 3.1). Checked at TG12 install.
- **WebKit service workers in Playwright.** If Playwright's WebKit can't intercept with a service
  worker offline, the WebKit run proves the Dexie half (marks survive a reload offline and sync on
  reconnect), and the gap is recorded in the evidence file with the Chromium run as the full proof.
- **Safari storage eviction.** Safari can clear script storage for sites that aren't installed
  after 7 days without a visit, losing unsynced marks. Mitigations: push 2 seconds after each mark,
  ask for `navigator.storage.persist()`, and say on the help page that installing keeps data safe.
- **Time zones.** A device in another time zone must still mark the institution's "today": every
  date comes from `localDate(clock.now(), institution.timezone)`, never the device's date.

## Verification

- Every PR: the 15.5 gates pass locally, then in CI; the reviewer pass is clean.
- End of stage: a fresh clone passes `pnpm install --frozen-lockfile`, `pnpm lint`,
  `pnpm typecheck`, `pnpm test`, `supabase db reset`, `supabase test db`, `pnpm build` and the
  Playwright set; the staging preview passes the offline test on a real phone; the Owner's UAT.
