# Stage 6 plan: Tasks, focus, syllabus (release 0.6.0)

- Status: Written on 11 Dec 2026 while the Owner was away. The Owner said to take the best
  decision without asking, so every recommendation below is taken. Any of them can still be
  changed in review: each one names its alternative.
- Built so far: TG1 to TG3 (this plan and the pure domain rules in `packages/core`). TG4 onwards
  need code from Stages 0, 1, 2 and 5 that isn't merged yet (see "Entry").
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 6 adds the Tasks screen (checklist, board, reminders), the Focus screen (timer, syllabus,
stats), the Base mascot and the last four Home cards. Section 5.7 and 5.8 give the rules; 8.8 and
8.9 give the screens.

Sources read: spec 0, 3.3, 4.2 to 4.6, 5.1 (conventions), 5.7, 5.8, 6.0, 6.4, 6.6 to 6.8, 8.3,
8.4 (subject page), 8.7, 8.8, 8.9, 8.12, 8.13 (CSV rule), 9.6, 9.7, 9.8, 9.11, 9.12, 13.4, 14.1 to
14.3, 15.2 to 15.5, 17, 18 (Stages 0 to 6), 20.6; `docs/stages/stage-00-plan.md`;
`docs/stages/STATUS.md`.

## Entry

Stage 6 code past TG3 needs, merged:

| From | What Stage 6 uses |
|---|---|
| Stage 0 TG6 | `packages/core` `Clock`, `TEST_NOW`, `newId()` and the v5 helpers for `habit_checkins` and `syllabus_progress` |
| Stage 0 TG7, TG8 | `packages/ui` tokens, motion registry, Storybook |
| Stage 0 TG9, TG10 | The base migration (enums `focus_kind` and `card_priority`, the `updated_at` and `sync_seq` triggers), the Next.js app |
| Stage 1 | `packages/sync` (Dexie, outbox, `sync_push`, `sync_pull`), academics tables and seed (`course_units`, `course_outcomes`), `subjects`, `user_preferences` |
| Stage 2 | The mascot drawing shared by Pentose and Phosphate, Home v1 with its card frame, the toast with Undo, the sync chip |
| Stage 5 | The `reminders` table, its RLS, pgTAP and sync registration, the minimal "New reminder" sheet, notification permission, and the service worker's "Mark done" action (NTF-F-007) |

Agreed with the Stage 5 thread on 11 Dec 2026: Stage 5 owns the `reminders` table and the "Mark
done" action. Stage 6 owns the agenda rules and the full Reminders tab, and doesn't touch the
table.

## Scope (requirement IDs)

- TSK-F-001 Checklist, TSK-F-002 Board, TSK-F-003 Reminders, TSK-U-001 undo on every delete.
- FOC-F-001 Timer, FOC-F-002 Stats, SYL-F-001 Syllabus.
- HOME-F-002: the Focus, Checklist, Board and Reminders cards.
- 5.7 and 5.8 rules; 9.7 the Base mascot; SEC-S-016 for the focus CSV export.
- 8.4: the subject page's "Syllabus progress" section (left out of Stage 2 for this stage).

---

## Decisions (spec 0.5, recommendation taken)

**D1. Drag and drop for the board and the checklist** (3.3 has no drag library)
1. **Write it in `packages/ui`: a small `useSortable` hook on Pointer Events (mouse, pen and
   touch) with Motion values, plus keyboard pick-up (Space, arrows, Space, Escape to cancel) and a
   polite live region that announces each move. Taken.** The move rules are already pure and
   tested in core (`moveCard`, `keyboardMoveTarget`), so the hook only tracks the pointer and the
   drop slot. No dependency and no ADR (rule 0.4.5), and nothing added to the bundle budget.
2. Add `@dnd-kit/core` and `@dnd-kit/sortable` (about 20 KB gzipped). Mature keyboard and screen
   reader support, but it needs an ADR and the Owner's approval.

**D2. Where the timer settings live** (5.7 gives ranges, no screen does)
1. **A "Timer settings" sheet from a gear button on the Timer tab: focus, short break, long
   break, "Long break every", and "Start breaks automatically". Saved to
   `user_preferences.focus_settings` (synced). Taken.** It sits next to the thing it changes.
2. A Focus section in Settings.

**D3. Counting towards the long break**
1. **`completedFocusCount` counts completed focus sessions in the current cycle. A skipped or
   reset focus doesn't count, and the count goes back to 0 when a long break ends or is skipped.
   Taken.** This makes "1 of 4 before a long break" read correctly, and the rule "a long break
   after every 4 completed focus sessions" holds.
2. A running total, with a long break whenever it's a multiple of 4. Skipping a focus straight
   after a long break would then give another long break.

**D4. `auto_start_breaks`** (in 6.6, no behaviour in 5.7)
1. **When it's on, a break starts by itself when a focus session ends, by completing or by Skip.
   A focus session never starts by itself. Default off. Taken.**
2. Drop the field.

**D5. Which minutes count in the stats**
1. **Focus sessions only, including saved stopped ones (a reset or skip after at least 60
   seconds), because that time was spent focusing. Breaks are recorded but never counted.
   "Completed sessions" and the streak count completed focus sessions only. Taken.**
2. Completed focus sessions only.

**D6. Order of the Done group in Reminders** (5.8: "newest first", plus a general sort order)
1. **The general order (dueOn, remindAt with no time last, created time) reversed, so the latest
   due date comes first. Taken.** It keeps one sort rule for every group.
2. By `done_at`, most recently ticked first.

**D7. The three default board columns on more than one device**
1. **Give "To do", "Doing" and "Done" UUID v5 IDs from `user_id + "|board|" + n` (n = 0, 1, 2),
   added next to the 4.4.3 helpers, so two offline devices that both open the board create the
   same three rows instead of six. Taken.** It's the same idea 4.4.3 uses for natural keys.
2. UUID v7 and accept the rare duplicate set (the student deletes the extra columns).

**D8. The end-of-session chime and notification**
1. **A two-note sine chime synthesised with the Web Audio API (no audio file), with
   `navigator.audioSession.type = "ambient"` where supported so iOS honours the silent switch.
   The local notification is shown through the service worker only if permission was already
   granted (Stage 5); the timer never asks for it (NTF-F-001). Taken.**
2. A small audio file. Adds a precached asset, and an `<audio>` element ignores the silent
   switch on iOS.

### Spec clarifications (taken along with the decisions)

- a. The habit streak looks back 730 days, today included.
- b. A habit shows on a day (checklist and week dots) only from its creation date, so past weeks
  don't list habits that didn't exist yet. `createdOn` is `created_at` as a local date in the
  institution's time zone. The streak rule is unchanged.
- c. Base is neutral when no habit is due today ("complete" needs at least one).
- d. "Weekdays" in "New task" means every day except the institution's `weekend_days`
  (ACAD-F-001: nothing assumes NIT Trichy).
- e. "Next" puts the card at the end of the next column; on the last column the button is
  disabled.
- f. The Home board card lists every column's count, done columns included, plus open (not in a
  done column) and overdue counts. Cards whose column was deleted on another device are left out
  until sync settles.
- g. The Home reminders card shows open reminders due today or later. Overdue ones show in the
  tab.
- h. The timer state keeps 5.7's fields and adds `sessionStartedAt` and `subjectId`;
  `pausedRemaining` is in milliseconds. It's local only: a Dexie table `focus_timer` (one row),
  not synced, cleared on sign-out.
- i. A session record's `date` is the local date of its first start. A completed session's
  `actualSeconds` equals `plannedSeconds`, pauses included. Sessions that ended while the tab was
  closed are saved on the next load with their real times; with auto start, a break that also
  ended is saved too.
- j. Syllabus courses are the current term's active subjects that are linked to a course. Coverage
  is by units, overall coverage weighs every unit equally, and percents are rounded down so 100%
  means every unit. Hours are the sum of `lecture_hours`; courses without hours add nothing.
  Ticking "Covered" stores today; unticking soft-deletes; ticking again restores the same v5 row.
- k. Stats "minutes by subject" is all-time. "Recent sessions" includes breaks (the kind column
  says which), 50 per page (0.6).
- l. The CSV export has the columns `date, started_at, kind, subject, planned_seconds,
  actual_seconds, completed`, CRLF line ends, the SEC-S-016 guard, and the file name
  `attendo-focus-sessions-yyyy-MM-dd.csv`. It's built in core, so the Stats tab doesn't load
  papaparse.
- m. Deletes (TSK-U-001) soft-delete at once and sync; Undo within 5 seconds clears `deleted_at`.
  Deleting a column with cards offers "Move cards to {column}" (default: the first other column)
  or "Delete cards too"; Undo restores the column and its cards together. A deleted habit keeps
  its check-ins, so Undo brings its streak back.
- n. Default column titles come from `messages/en.json` when the board is first created; after
  that they're the student's data.
- o. The date-only helpers live in `packages/core/src/tasks/local-date.ts`. If another stage adds a
  shared date module first, they move there at integration.
- p. Domain functions take `today` (a local date) or `now` (epoch ms) as arguments instead of
  reading the clock, so they stay pure and every test uses the 14.3 fixed clock.

---

## Task groups (one PR each, about 400 changed lines excluding tests)

Every PR runs the 15.5 gates locally, fills in the template, gets a reviewer pass, updates the
CLAUDE.md maps in the same PR, and isn't merged until the stage it depends on is merged.

**TG1 `docs/stage6-plan`: this plan** (done)
- Files: `docs/stages/stage-06-plan.md`, CLAUDE.md map row.

**TG2 `feat/stage6-core-tasks`: 5.8 rules in core** (done)
- IDs: TSK-F-001, TSK-F-002, TSK-F-003, HOME-F-002, 9.7 (Base mood).
- Files (`packages/core/src/tasks/`):
  - `local-date.ts`: date-only arithmetic, ISO weekday, Monday weeks, the date in a time zone;
  - `habits.ts`: streak, the day's checklist, week dots, "Weekdays" from `weekend_days`, the Home
    card, Base mood;
  - `board.ts`: default columns, `moveCard` (renumber source and target, clamp), keyboard
    targets, "Next", move all cards, reorder columns, close gaps, overdue, the Home card;
  - `reminders.ts`: agenda groups, sort order, the Home card;
  - `schemas.ts`: Zod input rules (title limits, weekdays, real dates, 24-hour times).
- Proof: Vitest, including both 5.8 streak vectors on the fixed clock (Tuesday 15 Sep 2026).
- Also creates the `packages/core` scaffold (package.json, tsconfig, Vitest with the 95% gate,
  ESLint), because Stage 0 TG6 isn't merged yet. At integration, TG6's scaffold wins; this PR
  keeps only its `src/` folders, tests and index lines.

**TG3 `feat/stage6-core-focus`: 5.7 rules and syllabus coverage in core** (done)
- IDs: FOC-F-001, FOC-F-002, SYL-F-001, SEC-S-016, D3, D4, D5.
- Files:
  - `src/focus/settings.ts`: defaults, ranges, a tolerant read of stored settings;
  - `src/focus/timer.ts`: the state machine (start, pause, settle, reset, skip, subject,
    settings, sequence, up next, restore), remaining time from the wall clock;
  - `src/focus/summary.ts`: today, week, total, completed, streak, last 7 days, by subject;
    recent sessions;
  - `src/focus/csv.ts`: the CSV export and the SEC-S-016 cell guard;
  - `src/syllabus/coverage.ts`: per course and overview.
- Proof: Vitest, including the clock text rule (25:00, never 24:59), the 4-session cycle, and
  the reload and closed-tab cases: a saved state restores with the right time left, and a timer
  that ran out while closed is completed on load (first half of the "survives reload" gate).

**TG4 `feat/stage6-db`: the Stage 6 tables**
- IDs: 4.4.1, 4.4.2, 6.4, 6.7, 6.8, SEC-S-003.
- One migration: `focus_sessions`, `habits`, `habit_checkins`, `board_columns`, `board_cards`,
  `syllabus_progress` (not `reminders`, which is Stage 5's):
  - the 4.4.2 columns and triggers, the 6.4 checks (`char_length`, `weekdays` non-empty with values
    1 to 7, `planned_seconds` and `actual_seconds` not negative);
  - foreign keys: `habit_checkins.habit_id`, `board_cards.column_id`, `focus_sessions.subject_id`
    and `syllabus_progress.course_unit_id`;
  - unique partial indexes `habit_checkins (habit_id, date)` and
    `syllabus_progress (user_id, course_unit_id)` where `deleted_at is null`; `(user_id, sync_seq)`
    on every table;
  - RLS: select own rows only, no write policies (6.7);
  - `sync_push` and `sync_pull` taught the six tables (a new migration with `create or replace`,
    never an edit of Stage 1's).
- `packages/db`: regenerated types and the six Zod row schemas.
- Proof: pgTAP per table (owner allowed, another user denied, anon denied, no direct writes),
  the checks, the unique indexes, and push/pull of each table. RLS coverage check stays green.

**TG5 `feat/stage6-sync`: Dexie tables and the timer store**
- IDs: 4.4.3, 4.4.4, FOC-F-001 (persistence), D7.
- Files: the Dexie schema version bump with the six tables and `focus_timer`; v5 IDs for
  check-ins, syllabus progress and the default columns (D7); `focus_settings` read through
  `readFocusSettings`.
- Proof (`fake-indexeddb`): a check-in toggled on two "devices" ends as one row; the timer state
  written, the database closed and reopened, and the timer resumes (second half of the gate);
  sign-out clears `focus_timer`.

**TG6 `feat/stage6-ui`: Base mascot and drag primitives**
- IDs: 9.7, D1, MOT-U-003, MOT-U-009, 13.4.
- Files (`packages/ui`):
  - Base (rectangle 4:3, radius 12, `#eb6834` / `#d95926`) on the shared mascot drawing, with
    happy and neutral faces and the idle loops (hop, breathing), paused off-screen and when the
    tab is hidden, static in None mode;
  - `useSortable` (D1) and a live-region announcer;
  - `SwipeToDelete` row (swipe left, release spring, keyboard Delete as the alternative).
- Proof: unit tests for the drag hook's keyboard path and announcements; Storybook stories for
  each mood in both themes and both motion modes; visual snapshots.

**TG7 `feat/stage6-tasks-checklist`: the Checklist tab**
- IDs: TSK-F-001, TSK-U-001.
- `/app/tasks?tab=checklist`: week selector with arrows, the day row with progress dots, ticks
  with streaks ("4 in a row"), "New task" sheet (title, weekday chips M T W T F S S, "Every day",
  "Weekdays"), edit, drag to reorder, delete with Undo, the empty state (9.12), skeleton and error
  states. All strings in `messages/en.json`.
- Proof: component tests (70% gate for features), axe on the tab in both themes.

**TG8 `feat/stage6-tasks-board`: the Board tab**
- IDs: TSK-F-002, TSK-U-001.
- Columns side by side from 1024 px, tabs per column on phones; add, rename, reorder and delete
  columns (move or delete cards); cards with due chip (red when overdue), priority dot, "Next";
  the card sheet with notes; drag and drop with pointer, touch and keyboard (D1); the inline
  "No cards yet".
- Proof: component tests for every keyboard move and the delete-column choices; Playwright
  keyboard drag with axe; the manual screen reader check recorded in the evidence file.

**TG9 `feat/stage6-tasks-reminders`: the Reminders tab**
- IDs: TSK-F-003, TSK-U-001.
- The four agenda groups, extending Stage 5's sheet with editing; tick to mark done; swipe left
  to delete with Undo (Delete key on desktop); the empty state.
- Proof: component tests for grouping and the undo path.

**TG10 `feat/stage6-focus-timer`: the Timer tab**
- IDs: FOC-F-001, D2, D4, D8.
- The dial (SVG ring with minute ticks, the arc as a `stroke-dashoffset` driven by a Motion value,
  no React state per frame), kind label, clock text, subject chooser, Start/Pause, Reset, Skip,
  "1 of 4 before a long break", the "Up next" and "Today" cards, the settings sheet (D2). One
  timeout for the end of the session plus a check on `visibilitychange`, so a throttled
  background tab still completes on time when it wakes. Chime and notification (D8).
- Proof: component tests with the fixed clock; Playwright with `page.clock`: start, reload,
  time left is right; close the page, advance past the end, reopen, the session is in Stats.

**TG11 `feat/stage6-focus-stats-syllabus`: the Stats and Syllabus tabs**
- IDs: FOC-F-002, SYL-F-001, SEC-S-016, 8.4.
- Stats: today, week and total minutes, completed sessions, streak; the 7-day bar chart
  (Recharts 3, 9.11, with "Show as table"); minutes by subject; recent sessions with "Load more";
  Export CSV; the empty state (Pentose, 9.12).
- Syllabus: the overview, course cards that expand to units with topic chips, a "Covered" tick
  with its date, course outcomes, a coverage bar per course; the same section on the subject page.
- Proof: component tests; axe on both tabs in both themes. Recharts is pinned when added and
  ADR-0021 updated (it's in 3.3).

**TG12 `feat/stage6-home-close`: Home cards, journey 9, release**
- IDs: HOME-F-002, journey 9, the three exit gates.
- Home: Focus (minutes today, a play button that opens the timer and starts it), Checklist (up to
  5 with ticks, "N of M done"), Board (counts and overdue), Reminders (next 3), in `home_layout`
  order and hideable.
- Playwright journey 9: habit streaks across a mocked week; board drag with the keyboard; a
  reminder marked done from the notification action (uses Stage 5's handler).
- `docs/stages/stage-06-evidence.md`, traceability rows, the changeset for 0.6.0.
- UAT (Owner): tick habits across a few days on a phone, move cards with touch and with the
  keyboard on a laptop, run a focus session, reload mid-session, close the tab and reopen after it
  ends, check the session and the chime (iPhone silent switch if available).

---

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journey 9 passes | TG12 |
| The timer survives reload and tab close (test) | TG3 (core), TG5 (Dexie), TG10 (Playwright with `page.clock`) |
| Keyboard drag and drop on the board passes axe and a manual check | TG8, recorded in TG12's evidence |

## Risks

- **Parallel stages:** every stage thread is creating `packages/core` files at once. This plan
  keeps Stage 6's code in its own folders (`tasks/`, `focus/`, `syllabus/`) so the merge only
  touches the scaffold and the index.
- **Dependency audit:** `pnpm audit --audit-level=high` fails on `main` today (eslint's
  `cross-spawn` advisories), so CI's audit step is red for every PR until Stage 0 updates or
  overrides it. Not caused by Stage 6.
- **Background tabs:** browsers throttle timers in hidden tabs, so the end chime and notification
  can arrive up to a minute late there. The recorded times stay exact because they come from the
  wall clock (TG10).
- **iOS silent switch:** `navigator.audioSession` is Safari only. If no iPhone is available for
  UAT, it's recorded as not verified.
- **Hand-written drag (D1):** touch scrolling versus dragging needs a press delay (250 ms) on
  touch. Covered by Playwright touch emulation and the UAT.

## Verification

- Every PR: the 15.5 gates locally, then in CI; reviewer pass clean.
- End of stage: on a fresh clone, install, lint, typecheck, unit tests, `supabase test db`, build,
  the Playwright smoke set and journey 9, then the UAT above.
