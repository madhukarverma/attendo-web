# Stage 2 plan: Attendance core (release 0.2.0)

- Status: Approved by the Owner on 24 Dec 2026 ("Approve and build"), with the recommended option of
  each decision. Written by the Agent the same day, after the Owner chose "Start Stage 2".
- It replaces the draft of 10 Dec 2026 in pull request 12, written before Stages 0 and 1 existed.
  That draft's tested rules are reused, not written again.
- Stage 1 is accepted. Stage 0 still waits for the Owner's steps (the restore drill, the LSP step
  and its acceptance test); the Owner's choice above starts Stage 2 before them (0.1 item 1).
- Each pull request merges once its checks are green (the Owner's approval of 11 Dec 2026).
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## In short

- **What students get:** mark each class present, absent or "no class", by tapping or by swiping;
  undo; their percentage and what it means in plain words ("Can miss 5", "Attend the next 8"); a
  page per subject with its history; a real Home; and all of it with no connection, installed on
  the phone like an app.
- **What it needs from the Owner:** the approval, which includes two build tools outside the
  spec's list (D1); the backups set up before release 0.2.0; and a test at the end, on a phone and
  a laptop.
- **What it leaves for later:** the timetable, holidays and moving to the next semester (Stage 3),
  groups (4), notifications (5), syllabus (6), grades and statistics (7).
- **Dates:** Semester I ran from 13 Aug to 17 Dec 2026 and Semester II starts on 4 Jan 2027. A
  release by then lets students mark from the first day.

## Context

Stage 1 left a working app shell, a student's subjects saved on the device first and synced, and
placeholder tabs. Stage 2 fills Classes and Home. It delivers the 5.1 and 5.3 rules with their
vectors (5.2 came with Stage 1), `attendance_marks` and its sync, ATT-F-010, 011, 012, 020 and 030,
the subject page without syllabus and grades, Home v1, the moving Pentose and Phosphate, the empty
states of Classes, the sync chip's missing half (the SYNC-204 banner), and the PWA: install, the
service worker and offline pages.

Sources read: spec 0, 3.1, 3.3, 4.2 to 4.8, 5.1 to 5.5, 6.0, 6.4, 6.7, 6.8, 8.3, 8.4, 8.12, 9.2,
9.5 to 9.12, 10.1, 13, 14, 15.2 to 15.7, 17, 18 (Stages 1 to 3); the Stage 1 plan and evidence;
STATUS.md; the code of 0.1.1; the draft in pull request 12.

**Checked on 24 Dec 2026, on a throwaway copy of 0.1.1:** `next build` with Turbopack, then
`serwist build`, wrote a worker of 12 KB (gzipped) with a list of 68 files (2.1 MB unpacked; all
of the app's JavaScript is about 490 KB compressed). With the connection off, in Chromium 161 and
in WebKit 27.2 (Playwright's image):
- a page opened and reloaded from the worker's copy, and a page with a per-request nonce ran its
  scripts (the copy keeps the headers it came with);
- one kept copy of a `[id]` page opened under an address never visited, and showed the right one;
- a link between two kept pages worked: Next.js falls back to a full page load, which the worker
  answers;
- a page never kept showed "You're offline".

---

## Decisions (numbered options, the recommended one first; the Owner's approval took them)

**D1. Tools that build the service worker** (3.3 lists `@serwist/next` and `serwist`; anything
else needs an ADR the Owner approves, 0.4 rule 5)
1. **Keep the Turbopack build and add a second step, `next build && serwist build`, with two
   build-time packages: `@serwist/cli` 9.6.0, from the makers of `@serwist/next`, which names it
   for this, and `esbuild` 0.28.2, which bundles the worker and is already in the lockfile through
   Storybook and Vite. Recommended.** Neither reaches a student's browser, no page changes size,
   and the check above used exactly this. With what they depend on, Serwist's packages add about 85
   entries to the lockfile, for building only; the daily advisory checks (SEC-S-029) read them like
   the rest. ADR-0036 records it.
2. Build the whole app with webpack (`next build --webpack`, the fallback in 3.1). No tool of its
   own for the worker, but every page's JavaScript changes size while `/sign-up` is 0.4 KB under
   its budget, and the app would be built by another tool than the one Stage 1 was tested with.
3. A worker written by hand, without Serwist. No package at all, but the file list, the versions
   and the clean-up become our own code to get right, on the one part that can't be taken back
   with a reload.

**D2. What the server checks on a mark** (4.4.5 checks only the owner)
1. **`sync_push` refuses a mark whose subject isn't the caller's (`SYNC-203`), a mark dated later
   than tomorrow in the college's time zone (`ATT-301`; the day of slack covers midnight and a
   wrong device clock, and clearing a mark is never refused for its date), and a mark whose ID
   isn't the 4.4.3 one for its student, subject and date (`SYNC-203`). A table check refuses "No
   class" with 2 sessions. Recommended.** The ID check
   settles the open issue in STATUS.md: nobody can take another student's ID first. A mark on an
   archived subject is accepted, because one made offline before another device archived the
   subject would otherwise be refused for good; `ATT-302` stays the app's own rule.
2. Key the table by student and ID instead of checking the ID. It needs a different primary key
   from the other synced tables, and the sync functions would treat marks as a special case.
3. The owner check only, as 4.4.5 has it.

**D3. What opens without a connection** (4.8: the page's copy "from the last online visit")
1. **The worker keeps only pages on a list, whose HTML holds the student's ID and nothing else of
   theirs: Home, Classes and the subject page as soon as it runs, once per release, and the other
   tabs and Settings › Appearance after their first visit. Marks come from the device database,
   and the student's name, the term with its dates and the college's rules from the shared data
   kept on the device (clarification t). One copy of the subject page serves every subject,
   because it reads its subject from the address. Recommended.** A student can mark and look at any
   subject offline from the first day, and a kept page can't show last semester's subjects.
   Settings › Account and Academics hold the email address and the term, so they aren't kept and
   need a connection, as changing them does.
2. Only pages opened before, as 4.8 says. A subject not opened online yet shows "You're offline".

**D4. Background Sync** (4.4.7, 4.8: the tag `attendo-sync`, where the browser supports it)
1. **The worker asks an open Attendo tab to sync; with none open, the marks go up the next time
   the app opens. Recommended.** The worker never holds or refreshes the student's session, and
   the app behaves the same on iPhone and in Firefox, which have no Background Sync (caniuse, 23
   Dec 2026).
2. The worker sends the marks itself, with the app closed. It would have to read and refresh the
   session cookie, and two refreshers at once can end the student's session (refresh-token reuse
   detection, AUTH-F-005). It would work on Chrome and Edge only.

**D5. What needs the timetable, before Stage 3 brings it** (8.3 and 8.4 name it, 18 puts it in
Stage 3)
1. **Leave it out. Recommended.** Subjects are ordered A to Z by short name, in the list and in
   the swipe stack, with no "Not on today's timetable" fold; the attendance card hides "3 classes
   today, 1 marked"; the mascot line has the weekend line only ("It's the weekend. No classes
   today."). The event lines, and the strip's tints and event dots, come with the calendar.
2. Stand-ins, such as "2 of 8 subjects marked today". It isn't the number of classes today, and a
   wrong number is worse than none.

**D6. "N subjects below 75%" when targets differ** (ACAD-F-001: no 75 in the code)
1. **The number is the target the subjects share; when they differ, "N subjects below target".
   Recommended.** Each subject's own label already uses its own target (9.2).
2. Always the college's minimum. It would be wrong for a subject whose target the student raised.

**D7. How a student installs Attendo** (18: "the PWA install"; no screen is specified)
1. **"Install app" in the avatar menu, shown only when the browser offers it (Chrome and Edge, on
   Android and computers), and a help answer for iPhone (Share, then "Add to Home Screen").
   Recommended.** Nothing pops up by itself. The in-app guide for iPhone comes with notifications,
   which need it (Stage 5, 8.7).
2. The browser's own install button only.

### Spec clarifications (taken along with the decisions)

- a. ATT-F-012: days before the term's first day are read-only like future ones, with the hint
  "This day is before the term started". Days after its last day can be marked, up to today.
- b. ATT-F-011: ×2 carries over between present and absent. "No class" always stores 1, and
  leaving it starts at 1 again.
- c. 9.2 and 9.7: "within 5 points" includes exactly 5 (80% at a 75% target is "Close to 75%"). A
  subject with nothing held is on track. Pentose is neutral with no subjects, and until a first
  class was held. Phosphate looks at the subjects marked on the selected day, "No class" included.
- d. 5.1: the outlook's "ends at Y%" has one decimal, rounded down (it's below the target).
- e. 5.1: the "active" subjects of Classes and Home are those of the student's current term that
  aren't archived. A semester changed in Settings keeps the old term's subjects until the move of
  Stage 3 archives them (ACAD-F-002), so they mustn't count twice.
- f. 5.5, the day strip before the calendar: from the term's first day or 7 days ago, whichever is
  earlier, to its last day or 7 days ahead, whichever is later. For NIT Trichy these are the first
  class and the last exam, so Stage 3 changes nothing visible.
- g. 8.4, the header: the calendar button opens the browser's own date picker, limited to the
  strip's days; pressing the date goes back to today. The strip is one stop for the Tab key, and
  the arrow keys move by a day.
- h. 8.4, the toast: "Marked DSA present", "Marked DSA absent", "Marked no class for DSA" and
  "Cleared DSA", each with "Undo". ×2 shows in the first two ("Marked DSA present ×2").
- i. ATT-F-020: if the drag and its projected end point different ways, the projected end wins (a
  flick back means "no"). The way the card has gone further, in pixels, decides the direction (TG8:
  not the one with more progress to its threshold, as this said first. A phone's card can be so low
  that 20% of it is about 30 px, and a thumb that swipes across sinks as much). The five buttons do
  everything a drag does.
- j. 3.3 and MOT-U-009: `motion` with `domAnimation` has no drag, so the swipe card follows the
  pointer itself and writes Motion values; core's rules decide. Motion loads only when Swipe is
  opened.
- k. MOT-U-007: rows that open with the page don't fade in one after another. Classes opens on
  every visit, and a fade on a first page held back its largest paint in Stage 1.
- l. HOME-F-002: Stage 2 has one card. Home reads `home_layout` (its order and what is hidden), and
  the control to hide or reorder comes with the second card, in Stage 3, with the SQL checks that
  STATUS.md lists.
- m. HOME-F-001: the avatar button shows the student's initial and sits in the header of every
  app page, where it replaces the phone's Settings link. Pictures come with the Profile settings
  (8.12). "Sign out" runs the same steps as Settings › Account (4.4.9). The unread dot on the
  notifications button comes with notifications (Stage 5).
- n. HOME-U-001: the device remembers that a first pull has finished, so "no subjects yet" is
  never shown for "not fetched yet". Until then Home says "Hi" and "–%" where 9.12 has blocks:
  they are its largest texts, and Chrome only counts when a text first shows (PERF-N-001).
- o. 4.8, updates: the toast "A new version is ready · Reload" stays until it is pressed or
  closed, not 5 seconds. "Reload" lets the new worker take over and reloads that tab only.
- p. 4.4.9 and 4.8: signing out also deletes the worker's kept pages, which carry the student's
  ID.
- q. The dates that matter are the college's: "today" comes from the device's clock in the
  college's time zone, never the phone's own zone, and moves on at midnight with the app open.
- r. 14.3: this stage gets twelve more test students, `student7@example.com` to
  `student18@example.com`. For each browser of the nightly run: one for marking (journeys 2 and 3
  run one after the other), one for the offline journey and one for the offline pages (TG11),
  since the files run side by side. The browser's clock is fixed at 15 Sep 2026; the server's is
  real. (TG12 added one more, `student19@example.com`, for the speed checks; TG13's pictures show
  their screens.)
- s. 10.1 asks for landing screenshots "from staging with seed data". Staging has no test
  students, so they come from the same app on the local stack with made-up marks. Features of
  later stages keep their mascots until they exist.
- t. 3.3, 4.6 and ADR-0008: the student's name and current term (with its dates), the college's
  rules and the programme's courses (their short names, 5.2, and what "Add from my programme's
  courses" lists, 8.4) are shared data. The browser reads them through TanStack Query, the student's
  own part fresh for 60 seconds and the college's rows for 24 hours (PERF-N-008).
  `@tanstack/react-query-persist-client`, which Stage 1 didn't need yet, keeps the last copy in the
  student's device database until they sign out.
- u. 4.4.9: a session can end without a sign-out, and another student can then sign in on the same
  browser. So before a page under `/app` opens the device's data, it compares its student with the
  one in the session cookie, expired or not, which needs no connection. If the cookie is another
  student's, the page deletes the kept pages and loads again; if there is none, it opens
  `/sign-in`. The engine compares them before each push and pull, and refuses pulled rows of
  anyone else. A tab whose session ends while it is open goes on saving on the device.
- v. 4.4.5 and 17: once the server accepts a newer change of a row, its older refused ones are
  dropped, so clearing or correcting a mark the server won't take also ends the SYNC-204 banner.
  The same banner says "Your session expired. Sign in again to sync. (SYNC-202)", with "Sign in",
  when it has.
- w. 9.7: the onboarding finish (the three shapes slide together once, in 600 ms), which Stage 1
  left out, plays on Home's welcome card.

---

## Versions

Pinned when they're added, each checked with `pnpm view`, with ADR-0021 updated in that pull
request.

| Package | Expected | Where | Why |
|---|---|---|---|
| `@serwist/next`, `serwist` | 9.6.0 | `apps/web` | 3.3, the service worker |
| `@serwist/cli`, `esbuild` | 9.6.0, 0.28.2 | `apps/web`, build only | D1, ADR-0036 |
| `@tanstack/react-query-persist-client` | 5.108.9 | `apps/web` | 3.3 and ADR-0008, shared data kept on the device; the same version as `@tanstack/react-query` |
| `motion` | 15.0.3 | `packages/ui` (the sheet, TG6, and the cards, TG8) | 3.3 names major 12, which has had no release since 13.0 (5 Aug 2026), so 3.1 takes the newest major. It still has `LazyMotion`, `domAnimation` and `m`. ADR-0013 and ADR-0021 say 14.x; TG6 updates both |
| `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu` | 1.3.6, 2.3.1 | `packages/ui` | 3.3, the sheet and the avatar menu |

---

## Task groups (one PR each, about 400 changed lines excluding tests and generated files)

Every PR follows the Stage 1 routine: the 15.5 gates locally, the PR template, a reviewer pass in a
fresh context, its rows in `docs/traceability.md`, the maps in the same PR, a changeset when a
student can see the change, and a tick in STATUS.md. A group that grows well past 400 lines is
split into parts, as Stage 1's TG12 was. Each merge shows on https://attendo-staging.vercel.app;
production changes only with the release.

**TG1 `docs/stage2-plan`: save the plan**
- Files: this plan; STATUS.md; the CLAUDE.md map row.
- Proof: docs only, reviewed in the PR, merged once the Owner approved.

**TG2 `feat/stage2-core-attendance`: the 5.1 rules, marking, undo and the college's dates**
- IDs: 5.1, ATT-F-010, ATT-F-011, ATT-F-012, ATT-F-030, 9.2 (status meaning), 0.6, PERF-N-016;
  clarifications a, b, c, d, e, f, q.
- Files in `packages/core/src/`:
  - `attendance/summary.ts`, `display.ts`, `marking.ts`, `undo.ts` and `memo.ts`, from pull
    request 12;
  - `dates/`: the date and time in a time zone, adding days, and the strip's range and which of
    its days can be marked. It takes over `onboarding/dates.ts` and the app's `dateIn`
    (`features/onboarding/queries.ts`), so there is one of each.
- Proof: every 5.1 vector and display example word for word; rounding cases that fail without
  `EPSILON`; 50 undo entries, the oldest dropped; the minutes around midnight in Asia/Kolkata;
  95% coverage.

**TG3 `feat/stage2-marks-db`: the marks table and the sync functions**
- IDs: 6.4, 6.7, 6.8, 4.4.2, 4.4.3, 4.4.5, 4.4.6, SEC-S-003, SEC-S-023, ATT-301; D2.
- Files:
  - a new migration: `attendance_marks` with the 6.4 and 4.4.2 columns, the "No class" check, the
    two 6.8 indexes, the `updated_at` and `sync_seq` triggers, a select-only policy on one's own
    rows and explicit grants. `subject_id` restricts deletes, as synced tables must (migrations
    rule);
  - a function that works out 4.4.3's v5 ID in SQL (`pgcrypto` is there since the base
    migration), `sync_apply_attendance_mark`, its branch in `sync_apply_op`, whose refusals now
    carry their own code, and marks in `sync_pull`;
  - the database types, the role matrix test, `supabase/CLAUDE.md`.
- Proof, in pgTAP:
  - a student reads their own marks; another student and a visitor read none; nobody writes
    directly;
  - a push applied twice changes one row; the later of two edits wins; clearing and marking
    again keeps the same row;
  - someone else's subject, a wrong ID, the day after tomorrow and "No class" ×2 are refused with
    their codes; tomorrow, an archived subject and clearing a mark of a later day are accepted;
  - the IDs equal core's `attendanceMarkId` for the same vectors;
  - a pull pages through all three tables in order, deleted rows included;
  - deleting an account still removes everything it owns.
- The deployed 0.1.1 keeps working on the new schema: it skips tables it doesn't know.

**TG4 `feat/stage2-marks-sync`: marks in the offline engine**
- Needs: TG2, TG3.
- IDs: 4.4.1 to 4.4.6, 4.4.10, HOME-U-001, SEC-S-007; clarifications n, u, v.
- Files:
  - `packages/db/src/schemas/attendance-marks.ts`: the strict row schema;
  - `packages/sync`: marks in the tables, the schemas, the watchers (by day and by subject) and
    the fake server with D2's refusals; "a first pull has finished"; the engine's half of
    clarification u; dropping refused changes that a newer one replaced (clarification v);
  - version 2 of the device database, with a pull cursor of its own. A tab still on 0.1.1 skips
    marks but moves the old cursor past them; with one cursor for both, 0.2.0 would never fetch
    those marks.
- Proof: Vitest with `fake-indexeddb`, 90% coverage:
  - the upgrade keeps the subjects and the changes waiting to be sent; an engine that works like
    0.1.1 pushes and pulls on the upgraded database, and the new engine still gets every mark
    (tried once with the real 0.1.1 build in a second tab, and after a rollback to it);
  - a day cleared and marked again is one row; a newer local mark survives a pull; two devices
    that marked offline end up equal;
  - with another student's session nothing is sent, and rows of another student are never stored;
  - a mark the server refuses, then cleared, leaves nothing waiting, both when it was cleared
    before the first push and after the fifth.

**TG5 `feat/stage2-device-data`: what every screen reads and writes on the device**
- Needs: TG4.
- IDs: 4.4.4, 4.4.5, 4.4.7 to 4.4.9, 4.6, PERF-N-008, SYNC-202, SYNC-204; clarifications t, u, v.
- Files:
  - `apps/web/src/lib/sync/`: one helper that opens the device database, follows rows and closes
    it, after the check of clarification u. Preferences and subjects each have their own copy
    today, and marks would be the third;
  - a write asks for a push 2 seconds after the last change (4.4.4), where today's screens ask at
    once; a tab of a newer release syncs beside an older one, under a lock of its own (0.1.1 would
    not notice its lock being taken over), so marks from other devices don't wait until the old
    tab closes;
  - shared data kept on the device (clarification t): the persist client in the shell, set to keep
    it until signing out rather than its usual 24 hours, and its small persister in
    `packages/sync` (3.3), so signing out deletes that copy with the rest;
  - the shell: a banner, "Some changes couldn't sync after several tries. (SYNC-204)" with
    "Retry" (4.4.5; the engine's half exists since Stage 1), and the one for SYNC-202.
- Proof: unit tests with a held clock: ten quick changes make one push; shared data from a week
  ago comes back without a connection, and is gone after signing out; "Retry" puts the refused
  changes back in order; the cookie check with an expired session, another student's and none; an
  open tab whose session ended still saves; a second student on the same browser never sees the
  first one's rows, and the first one's waiting changes are still there when they sign in again.

**TG6 `feat/stage2-ui-kit`: moving mascots and the components still missing**
- IDs: 9.6 (Sheet, ProgressBar), 9.7, 13.4, MOT-U-002 (marking), MOT-U-005 (mascots), MOT-U-008,
  MOT-U-009, SET-F-030, A11Y-N-001; clarification w; the mood rules in
  `packages/core/src/mascots/`, from pull request 12.
- Files in `packages/ui/src/components/`, each with stories for every state:
  - the idle loops (happy hop, sad sway, neutral breath), on `transform` only, paused when off
    screen or when the tab is hidden, and still in None mode;
  - the onboarding finish: the three shapes slide together once;
  - mark buttons: the look of the segmented control as three pressed or unpressed buttons, since
    a radio group can't be cleared by pressing it again (ATT-F-010), with a 100 ms colour change
    and one pop of the check icon;
  - ProgressBar with its target marker; Sheet (from below on phones with a handle and a swipe
    down, a centred dialog on wide screens); Menu, which grows from its button.
- Proof: unit tests (80%); the story checks in both themes with axe, the 9.6 sizes, None mode, and
  new screenshot baselines made in Playwright's image.

**TG7 `feat/stage2-classes`: Classes, list mode**
- Needs: TG5, TG6.
- IDs: 8.4 (header, day strip, list mode), ATT-F-010, ATT-F-011, ATT-F-012, ATT-F-030, ATT-301,
  ATT-302, 9.2, 9.7 (Phosphate), 9.12, MOT-U-002, PERF-N-004, PERF-N-010, A11Y-N-001; D5;
  clarifications a, e, f, g, h, q, r, t.
- Files:
  - `apps/web/src/features/academics/`: the student's name, term, college rules and courses' short
    names as two shared-data queries (clarification t), which Home reads too; changing the
    semester in Settings refreshes them;
  - `apps/web/src/features/attendance/`: `mark-store.ts` (reads and writes on the device),
    `hooks/`, `components/` (the screen, the strip, a subject's row, the marks);
  - `src/app/app/classes/page.tsx`; the day and the mode live in the address and change without a
    trip to the server, so they work offline;
  - the toasts in the shell, loaded with the first one; `attendance.*`, `errors.ATT-301` and
    `errors.ATT-302` with their help texts and `docs/error-codes.md`;
  - the twelve test students; `e2e/journey-attendance.spec.ts`.
- Proof: component and hook tests (70%), with every state of 9.12; journey 2 (`@smoke`): mark,
  see the percent and the line change, undo with the toast; the keyboard; axe in both themes.

**TG8 `feat/stage2-swipe`: swipe mode**
- Needs: TG7.
- IDs: ATT-F-020, ATT-U-021, ATT-F-030, MOT-U-003, MOT-U-004, MOT-U-006, MOT-U-007, MOT-U-009,
  13.4, PERF-N-003, PERF-N-007; clarifications i, j.
- Files: `packages/core/src/attendance/swipe.ts` (from pull request 12); the stack in
  `packages/ui/src/components/swipe-stack.tsx`; its five buttons, its keys and "All caught up!"
  (9.12) in `features/attendance/components/`, a chunk of their own with `motion`.
- Proof: core tests at exactly 28% and 20%, with flicks and flicks back; journey 3: mark three
  subjects by drag and by keyboard, undo across the two modes (8.4's first acceptance test); the
  buttons stay above the navigation on small phones; in None mode the card follows the finger,
  and nothing springs or flies off.

**TG9 `feat/stage2-subject-page`: a page per subject, and adding subjects**
- Needs: TG7.
- IDs: 8.4 (subject page, add subject), 5.1 (outlook), 9.7, ATT-302, PERF-N-009, MOT-U-010, D3.
- Files:
  - `src/app/app/classes/[subjectId]/page.tsx` and its components: the large percent, line and
    outlook, the progress bar with the target, the numbers, and the history, newest first, 50 at
    a time, each day editable;
  - one subject form: academics' own gains target, lecture hours, credits and colour, and serves
    Settings › Academics, this page and the "Add subject" sheet;
  - "Add from my programme's courses", carried from Stage 1 TG12, with onboarding's course list;
  - the row's name grows into the page's header with React's `ViewTransition` where the browser
    can, never in None mode (the whole row passed over the page's numbers on its way).
- Proof: tests of the form and the store; Playwright edits a past day and sees the numbers
  follow, archives a subject (ATT-302 and "Restore"), and adds one from the courses; axe.

**TG10 `feat/stage2-home`: Home and the avatar menu**
- Needs: TG5, TG6, TG7.
- IDs: HOME-F-001, HOME-F-002 (attendance), HOME-F-003, HOME-U-001, 5.3, 9.7 (Pentose), 4.4.9,
  PERF-N-005; D5, D6; clarifications e, l, m, n, t, w.
- Files:
  - `packages/core/src/`: the nickname and the greeting (from pull request 12), and the weekend
    line;
  - the attendance card in `features/attendance/`; Home's header and line in `src/app/app/` (4.5
    has no Home module, and routes compose features); the menu in the shell, with sign-out from
    `features/settings/`;
  - the welcome card, with the onboarding finish, and the "coming soon" texts, which still say
    marking comes later.
- Proof: the 5.3 vectors; the greeting at each boundary; component tests for every state of the
  card and for one shared target and several; a second visit shows the percent within 1 second;
  the shell stays under 220 KB (162.7 today); axe.

**TG11 `feat/stage2-pwa`: the service worker, offline pages and install**
- Needs: TG9, TG10.
- IDs: 4.8, 4.4.7, 4.4.9, PERF-N-008, SEC-S-028, 9.12; D1, D3, D4, D7; clarifications o, p, u.
- Files:
  - ADR-0036; `serwist.config.js` and `src/sw/`: the worker, and as pure functions what it
    keeps, for how long and under which name:

    | Request | What the worker does |
    |---|---|
    | The build's scripts, styles, fonts and icons, `/offline` | Kept when it installs (share images left out; the tool's own list forgets fonts) |
    | `/app` pages on D3's list | The network, for up to 3 seconds; then the kept copy; then `/offline` |
    | Other pages under `/app` | The network; `/offline` without one |
    | Public pages | The kept copy at once, and a fresh one for next time |
    | Sign-in screens, `/welcome`, `/onboarding` | The network; `/offline` without one |
    | `/api`, `/auth`, `/console`, Supabase, anything that isn't a plain read | Never touched |

    A redirect is never kept. The worker keeps only pages of its own release, whose scripts it
    has: while an update waits, a page of the new release is shown and not kept;
  - `src/lib/pwa/`: starts the worker once `/app` is idle (public pages never load it), has it
    keep D3's pages, shows the update toast, offers the install, and once installed asks the
    browser not to clear the device's data; it deletes the kept pages at sign-out and under
    another student's session (clarifications p and u);
  - the real `/offline` page; the iPhone help answer; `docs/runbooks/incident.md`: how to take a
    broken worker away (a worker that deletes its copies and removes itself).
- `pnpm --filter @attendo/web build` runs both steps, so Vercel, CI, the nightly run and the
  Release workflow need no change. The secret-leak check reads the worker too.
- Proof: unit tests of the table above, one per row. Playwright:
  - `/app/classes` and a subject never opened both open offline, also after the semester was
    changed in Settings (with the new one's subjects), and while an update waits;
  - two students on one browser, the first's session ended without a sign-out and the second on a
    slow connection: nothing of the first shows. No kept copy holds the email address, the name or
    the term, also after a visit to Settings › Account, and sign-out leaves none;
  - `/console` and `/api` never enter the cache, a page not kept shows `/offline`, and a new
    version shows the toast and doesn't reload.

  Lighthouse on `/app` stays at 90 or more.

**TG12 `test/stage2-offline`: journey 4 on every engine, and the speed checks**
- Needs: TG11.
- IDs: 14.2 (journey 4), 4.4.10, 8.4 (second acceptance test), PERF-N-002, PERF-N-005.
- Files: `e2e/journey-offline.spec.ts` (`@smoke`): go offline, mark three subjects, reload, see
  them, reconnect; a second browser signed in as the same student has them within 60 seconds. The
  nightly Lighthouse run measures `/app` with a week of marks, and `/app/classes`.
- Proof: green on Chromium in every PR, and on Chromium, WebKit, Pixel 7 and iPhone 14 in the
  nightly run, which the Release workflow repeats. Offline, Next.js logs the failed request before
  it falls back; the page checks allow exactly that line in this journey, nothing else.

**TG13 `feat/stage2-landing`: real screenshots on the landing page**
- Needs: TG10.
- IDs: 10.1 (carried from Stage 1 task 7), PERF-N-006, PUB-N-013; clarification s.
- Files: a script that takes them from the seeded app in both themes (as built:
  `apps/web/e2e/landing-pictures.spec.ts`, beside the journeys whose steps it takes); the hero, the
  three steps and the offline section of `/`.
- Proof: Lighthouse on `/` at 95 or more, no layout shift, alternative texts, the 150 KB budget.

**TG14 `docs/stage2-close`: evidence, version 0.2.0 and the Owner's test**
- Files: `stage-02-evidence.md`; every Stage 2 ID in `docs/traceability.md`; the threat model
  (marks, the worker, kept pages on a shared phone) and its review-log line; `docs/architecture.md`;
  `/help` read against what is live; the version PR for 0.2.0; pull request 12 closed, with a note
  where each part went.
- The Owner's test on staging, about 20 minutes:
  1. on a phone, open staging (it asks for the Vercel sign-in first), install Attendo and sign in;
     on a laptop, sign in with the same account;
  2. mark a week: some days online, some with the phone in flight mode, some on the laptop with
     its network off, in both modes, with an undo or two;
  3. reconnect both, and see the same marks and percentages on each;
  4. set motion to None and see the mascots stand still; sign out and see nothing left.

  Before 4 Jan 2027 that week is any week of Semester I (choose it in Settings › Academics); from
  4 Jan it can be the first real week of Semester II.
- On "accepted": release 0.2.0 (15.7), and STATUS.md.
- As built: the front page and four of the help's answers say "arrives in a later update" where a
  feature waits for its stage. The test's steps, with an ordinary teaching week of Semester I, are in
  [stage-02-evidence.md](stage-02-evidence.md), "UAT and release".

---

## Owner steps

| When | Step |
|---|---|
| Done, 24 Dec 2026 | Approved this plan |
| Before release 0.2.0 | The backups (`docs/runbooks/restore.md`, One-time setup): the Release workflow stops once production has a student and no backup. Claude prepares all but the key and the secret pastes |
| After TG14 | The test above |

## Exit gates and where they're proven

| Gate (18) | Proven in |
|---|---|
| E2E journeys 2, 3 and 4 pass | TG7, TG8 and TG12; all of them again in the nightly run |
| The offline test passes on Chromium and WebKit | TG12 |
| The core coverage gate passes | TG2, TG6, TG8 and TG10, then every PR |
| UAT: a week marked on a phone and a laptop, offline and online, and both agree | TG14 |

## Risks

- **A worker that misbehaves stays on phones.** It outlives a reload, unlike any other part. So
  `/app` always asks the network first, kept pages end with their release, the update never
  forces itself, and the runbook has a worker that removes itself, tried once on staging in TG11.
- **Data a phone clears.** Safari deletes a site's data after 7 days of use without a visit,
  unless the site is installed. Marks go up 2 seconds after they're made, so only marks made
  offline and never synced could be lost; the help page says so, and that installing prevents it.
- **Budgets.** The shell has 57 KB left and each page 60 KB. The menu, the sheet, the toasts and
  Motion load when they're first used. If one doesn't fit, I stop and ask with the report (0.5).
- **The free database.** A semester of five subjects with 40 lectures each and two labs is about
  230 marks. For 100 students that's under 10 MB of the 500 MB, plus a small log row per change,
  which the daily job clears from Stage 5 on (STATUS open issues).
- **Two versions at once.** On release day some tabs still run 0.1.1. The server's database
  accepts both, and TG4 tests the device's with both open and after a rollback.
- **A mark the server won't take.** A device whose clock runs days ahead can mark a day that
  hasn't come. The mark waits, the banner shows, and its help page says what to do: correct the
  clock, then clear the mark in the subject's history, or press "Retry" once the day has come.

## Verification

- Every PR: the 15.5 gates pass locally, then in CI; the reviewer pass is clean.
- End of stage: on a fresh clone, `pnpm install --frozen-lockfile`, `pnpm lint`,
  `pnpm typecheck`, `pnpm test`, `supabase start`, `supabase db reset`, `supabase test db`,
  `pnpm build`, then the full Playwright set. After that, the preview's Lighthouse run is green, a
  Release dry run passes, and staging passes the offline test on a real phone.
