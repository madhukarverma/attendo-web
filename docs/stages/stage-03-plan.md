# Stage 3 plan: Timetable and calendar (release 0.3.0)

- Status: Approved by the Owner on 31 Dec 2026 ("Approve and build"), with the recommended option of
  each decision. Written by the Agent on 30 Dec, after the Owner asked for work to go on side by
  side.
- It replaces the draft of 10 Dec 2026 in pull request 13, written before Stages 0 to 2 existed.
  That draft's tested rules are reused, not written again.
- Stage 2 is merged and on staging. It waits for the Owner's test, the backups and release 0.2.0.
  The spec says to start a stage only once the one before is accepted (0.2 item 8). The Owner's wish
  of 30 Dec to work side by side goes before that (0.1): from the approval on, groups are built
  and reviewed on their branches at once. Nothing of Stage 3 merges before 0.2.0 is out, so that
  release holds only what was tested.
- Each pull request merges once its checks are green (the Owner's approval of 11 Dec 2026).
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## In short

- **What students get:** a weekly timetable; "Now: DSA, B201, until 11:00 AM" on Home; the
  college's holidays and exams in a month calendar, with their own events beside them; Classes in
  the order of the day; the move to Semester II in a few taps; and all of it in Google Calendar or
  the phone's own, through a secret link.
- **What it needs from the Owner:** the approval, two secret values pasted in Vercel, a word on
  releasing the semester move early (D1), and a test at the end.
- **How it's built:** 14 task groups in four waves. Up to four are built at once, in folders of
  their own ([the map](#what-can-be-built-side-by-side)). Most new tests join the real parts
  together ([the list](#integration-tests)).
- **What it leaves for later:** the class group's timetable and its changes (Stage 4), reminders
  in the calendar and the feed (5 and 6, D5), statistics of an earlier semester (7).
- **Dates:** Semester II starts on 4 Jan 2027. Its classes run to 21 Apr and it ends on 14 May.

## Context

Stage 2 left Classes, Home with one card, a strip of days without tints, and pages for the
timetable and the calendar that say "on the way". The college's calendar has been in the database
since Stage 1, but no screen reads it yet. Stage 3 delivers 5.4 and 5.5 with their vectors,
ACAD-F-002, TT-F-001, CAL-F-001, 002 and 010, Home's "Next class" and "Exams" cards, the tints and
the mascot lines. It also brings what Stage 2 left for the timetable (its D5) and for a second card
(its clarification l): the order and the fold in Classes, "3 classes today, 1 marked", and the
control that hides and reorders Home's cards.

Sources read: spec 0, 3.3, 4.3 to 4.8, 5.4, 5.5, 5.9, 6.0 to 6.8, 8.2 to 8.6, 8.12, 9.2, 9.6, 9.12,
11 to 14, 15.3 to 15.5, 17, 18 (Stages 3 to 6); the Stage 2 plan and evidence; STATUS.md; ADR-0011;
the code of `main` on 30 Dec 2026; the draft in pull request 13.

**Checked on 30 Dec 2026:**
- The draft's 85 tests pass against today's seed files, with today's Node 26, Vitest and `ical.js`
  2.2.1, and cover all its lines. They include 68 class days in the July 2026 session and 70 in
  January 2027.
- Of the draft, `main` already has the course choices (`onboarding/subjects.ts`), the pack's shapes,
  the dates (`dates/local.ts`) and the strip's range (`dates/day-strip.ts`). Those stay as they
  are. The rest of its rules moves onto them.
- Google's servers can't fetch a feed from staging, which is behind Vercel's sign-in (D4).
- Google's help says a phone's Google Calendar app can't subscribe to a calendar by link: it takes a
  browser on a computer. The calendar then shows on the phone too.
- An error report to Sentry would carry a feed's secret link. The scrubber takes out emails, UUIDs
  and query strings, but not a token in a path, and it never looks at the part of a report where
  Next.js puts the page's address (`contexts.nextjs.request_path`): tried with a made-up address,
  which came out whole. TG11 closes both before a link exists.

---

## Decisions (numbered options, the recommended one first; the Owner's approval took them)

**D1. When students get the move to Semester II** (18 puts it in Stage 3; the semester starts on
4 Jan, before Stage 3 can be ready)
1. **Build it first (TG2) and release it by itself, as 0.2.1: after a five-minute test on staging,
   and once you say so. The rest follows as 0.3.0. Recommended.** Until then a student can change
   the semester in Settings › Academics, as today, but nothing on Home tells them to. It departs
   from 15.7 twice: a stage's feature goes out before its stage, and under a number meant for fixes.
   What else merges before 0.2.1 (rules, tables, components) shows on no screen; the second wave,
   which shows the first of it, waits until 0.2.1 is out.
2. All of it with 0.3.0. One release and one short test fewer, but students find the change in
   Settings by themselves, or keep marking Semester II's classes under Semester I.

**D2. A class that a student puts on a Saturday or Sunday** (8.5 allows it in the timetable; 5.5
never counts a weekend day as a day with classes)
1. **It takes place then, on Home, in Classes, in the calendar and in the calendar link. A holiday
   cancels it like any other class, whether the college's or one that the student added.
   Recommended.** Without such classes nothing changes: Semester I still counts 68 days with classes
   and Semester II 70, as the official calendars do.
2. 5.5 by the letter: a Saturday lab stands in the timetable, but Classes calls that day free and
   the calendar link leaves the lab out.

**D3. What Swipe asks about, once there is a timetable** (8.4: "the day's unmarked subjects")
1. **On a day with classes, the subjects of that day's timetable, in class order. On any other day,
   or without a timetable, every subject, as now. Recommended.** "All caught up!" then comes after
   three cards and not eight, and says "Every class on {day}'s timetable is marked." (9.12 has
   "Every subject is marked for {day}.", which stays for the other days). An extra class of another
   subject is marked in List, under "Not on today's timetable (5)"; one that Undo brings back also
   joins Swipe's cards.
2. Always every subject, with the day's first. Nothing is ever left out, but each day ends with
   cards for classes that didn't happen, and a quick thumb marks one by mistake.

**D4. The check in Google Calendar** (18's exit gate: "the feed validates in Google Calendar")
1. **Before the release, import the feed's file from staging into Google Calendar, which shows that
   Google accepts and reads it. Right after the release, subscribe to a link of the real site and
   keep the screenshot. Recommended.** By then our own test has made a link, fetched it as a
   calendar app does and read it, on every pull request.
2. Let Google into staging for the check, with one of Vercel's bypass secrets in the link (free on
   our plan). The whole path is seen before the release, but that secret opens every deployment of
   the project to whoever has the link, until it is deleted.

**D5. Reminders in the calendar and the feed** (CAL-F-001 and CAL-F-010 list them)
1. **Leave them out until they exist. Recommended.** Their table comes with Stage 5 and their screen
   with Stage 6 (18). Each brings its line to the agenda, and Stage 5 the "Include reminders" box
   with the column it needs.
2. Bring the table and its sync forward into this stage. Nothing would show in it: the sheet that
   makes a reminder comes with Stage 5.

### Spec clarifications (taken along with the decisions)

- a. 5.4: the timetable has the slots of the current term's subjects that aren't archived. A slot
  has no dates of its own, so a change to the timetable also changes the order in which past days
  show their subjects. It never touches a mark.
- b. Rule 0.4.8 and ATT-F-011: a subject with two classes on a day has one card, with both times.
  ×2 is never set by itself.
- c. 8.4: on a day without classes nothing is folded; the list is A to Z, as now. The fold is open
  when one of its subjects is marked on that day.
- d. 8.3, the attendance card: "3 classes today, 1 marked" counts the day's classes, and a subject's
  mark covers all of its classes that day. Without classes it says why: "No classes today: Diwali",
  "Weekend", that classes haven't started or have ended, or only "No classes today" on a weekday
  whose timetable is empty. Without a timetable the line stays away, as now.
- e. 8.3, "Next class": after the day's last class, "No more classes today"; on a day without any,
  the same words as d; without a timetable, 9.12's "Add a class". 5.4's "next" goes by the weekday
  alone, so on a holiday it would name a class that doesn't happen. Group changes come with Stage 4.
- f. 8.3, "Exams": exams and deadlines of the next 14 days, those already running included, the
  student's own beside the college's. With none, one line says so.
- g. HOME-F-002: "Edit Home" below the cards opens a sheet with the cards that exist, each with
  "Show" and two buttons, up and down. A hidden card never shows for a moment on a visit (STATUS,
  open issue of Stage 2 TG10).
- h. 5.5: when several events share a day, the line, the tint and the agenda go by 5.5's priority,
  then the earlier start, the shorter event and the title. Only the college's own events say when
  classes and the semester begin and end.
- i. 5.5: the weekend line doesn't show on a weekend day with classes (D2).
- j. 0.6: times read "10:00 AM", also in "Overlaps with DSA 10:00 AM to 11:00 AM".
- k. 8.5: on phones the week shows one day at a time, with the days as tabs, since a class's name,
  room and times don't fit a fifth of a small screen. Wider screens show the whole week.
- l. 8.5: both pages open without a connection from the first day, like Home and Classes (Stage 2
  D3). The calendar's events are the college's shared data, kept on the device for 24 hours at a
  time (PERF-N-008) and shown however old while there is no connection.
- m. ACAD-F-002, the order of the move: it starts once the device has everything from the server.
  The server takes the new term, then the device saves the new subjects and archives the old ones in
  one step, and syncs them. A course that the new term already has is skipped, so the move done
  twice, in two tabs, adds nothing twice. If it stops in between, Settings offers the new term's
  subjects, as it does today, and every screen shows only the current term's. For the same reason a
  student who changed the semester by hand before this exists needs nothing more: Semester I's
  subjects stay unarchived, and no screen shows or counts them. Archiving them unasked would hide
  them from someone who changed it by mistake and goes back. The move's class group step comes with
  Stage 4.
- n. ACAD-F-002: "You can still see its attendance and add its results" waits for Stage 7. Until
  then the last step says "Semester I is saved, with every mark", and that seeing it again arrives
  in a later update.
- o. ACAD-F-002, "Later": kept on the device for 3 days, so it isn't synced. The action in Settings
  is there from the same day as the card.
- p. CAL-F-010, times: RFC 5545 has no `TZID` on a time in UTC, so the feed names the college's time
  zone once, in `X-WR-TIMEZONE`. A day-long event ends on the day after its last, as the RFC says.
- q. CAL-F-010: an event's note stays out of the feed. The link hands what it holds to Google or
  Apple, and the title is what a calendar shows.
- r. CAL-F-010, on phones: "Add to Google Calendar" says that Google needs a computer for it. "Add
  to Apple Calendar or Outlook" works on an iPhone.
- s. CAL-F-010: more than 60 requests an hour get a 429 without a body. A token of the wrong shape,
  an unknown one and a revoked one all get the same empty 404. CAL-412 shows in the app, when a
  link was reset or turned off on another device.
- t. 14.3: this stage gets 16 more test students for Playwright, `student20@example.com` to
  `student35@example.com`: one per browser for each of the semester move, the timetable, the
  calendar and the feed, whose files run side by side. TG2 adds them all, so that no two groups
  change that file. The integration tests make their own students.
- u. 5.5, the strip's end: "the last exam's end, or else classes_end" is the later of the two, so a
  calendar that has its assessments but not yet its final exams doesn't cut off the last weeks of
  classes. The same day for both of today's calendars (added with TG3).
- v. 5.5, the deadline's line: "{t lowercased first letter}" is for a word such as "Last". One such
  as "DBMS" keeps its capitals: "Reminder: DBMS assignment", not "dBMS assignment" (added with TG3).

---

## Versions

No new package reaches a student's browser.

| Package | Expected | Where | Why |
|---|---|---|---|
| `ical.js` | 2.2.1 | `apps/web`, tests only | 3.3 names it for reading the feed in tests. Not in `packages/core`, whose tests may import only Vitest (4.5, enforced by lint) |

---

## What can be built side by side

Groups of one wave touch different folders, so each can have its own thread and branch. A wave
starts when the groups it needs have merged.

| Wave | Groups at once | Needs |
|---|---|---|
| 1 | TG2 semester move, TG3 rules, TG4 database, TG5 components | 0.2.0 released, to merge |
| 2 | TG6 what the screens read and write, TG11 the feed | TG3 and TG4; TG6 also TG2; to merge, 0.2.1 out or not wanted (D1) |
| 3 | TG7 timetable, TG8 calendar, TG9 Classes, TG10 Home | TG5 and TG6; TG10 also TG2 |
| 4 | TG12 journeys, TG13 landing page, then TG14 the close | The groups before |

Which group owns which files:

| Group | Its own folders and files |
|---|---|
| TG2 | `packages/core/src/academics/`, `features/academics/`, `scripts/seed/test-users.ts`, `e2e/journeys.ts` |
| TG3 | `packages/core/src/calendar/`, `timetable/`, `dates/` |
| TG4 | `supabase/`, `packages/db/` |
| TG5 | `packages/ui/` |
| TG6 | `packages/sync/`, `features/timetable/` and `features/calendar/` (their stores and hooks), `src/lib/pwa/kept-pages.ts` |
| TG7 | `features/timetable/components/`, `src/app/app/timetable/` |
| TG8 | `features/calendar/components/` (the month, the agenda, the event sheet), `src/app/app/calendar/` |
| TG9 | `features/attendance/` |
| TG10 | `src/app/app/page.tsx` and its `_components/`, two cards in `features/calendar/components/` |
| TG11 | `packages/core/src/calendar/ical/`, `src/server/ical/`, `src/app/api/ical/`, `features/settings/`, `src/lib/sentry/`, `src/lib/env-schema.ts`, `src/server/rate-limit.ts` |
| TG12 | `e2e/`, but for the landing page's pictures |
| TG13 | `features/public-site/`, `e2e/landing-pictures.spec.ts` |

- **Some files get a line from several groups at once:** `messages/en.json` (each group writes its
  own block), `docs/traceability.md`, `docs/error-codes.md` and the maps; in wave 1
  `packages/core/src/index.ts` (TG2, TG3); in wave 3 `soon-page.tsx`, from which TG7 and TG8 each
  take their page. TG2 adds one card to Home's page, before TG10 starts. Such lines merge by hand in
  a minute. TG6 makes both modules' `index.ts` and word lists, with a place for each screen, and
  puts the shared mascot line where Classes and Home each have their weekend line today, so that
  neither group takes away what the other still reads.
- **One module looks at another in one direction only:** academics, then timetable, then calendar,
  then attendance and Home. The day's plan (which classes a date has, and why none) lives in
  calendar, so four screens ask one place.
- **Merging goes one at a time**, through the thread that keeps the releases: the branch takes in
  `main`, its checks run again, then it merges. Nothing merges while a release runs. Only that
  thread writes STATUS.md, the tracker and the version.
- **What goes to a smaller model:** finding things, moving words and map rows, taking pictures.
  Rules, SQL, sync, security, screens and reviews don't.

---

## Integration tests

Most of this stage's new tests run the real parts together. They use the set that the
integration-test thread is adding now: `apps/web/integration/`, run with `pnpm --filter @attendo/web
test:integration` in the required `web` job and every night. There the database, its access rules,
Supabase Auth, the server actions, the route handlers and the sync engine are real; the browser's
database is `fake-indexeddb`. A test makes its own students, and a second device, with that set's
helpers. What needs a browser is a Playwright journey. TG2, TG6 and TG11 need that set on `main`;
its pull request comes before 0.2.0 or right after it.

| What is joined | What it proves | Group |
|---|---|---|
| Two devices, the sync engine and the database | A class and an event made offline on one reach the other; the later of two edits wins; a delete arrives; what the server refuses (`TT-401`, `CAL-411`, someone else's subject) comes back with its code and is gone once corrected | TG6 |
| The same changes, sent to the database and to the fake server | The engine's quick tests rest on rules that match the real ones (`sync-rules.test.ts`) | TG6 |
| An engine that works like 0.2.0's and the new one, on one device | An open tab of the old release loses nothing, sends nothing twice, and the new one still gets every class and event; a device updated and then offline shows Classes and Home at once | TG6 |
| The semester move, from the action to a second device | The term changes, the seven subjects are there, the old ones are archived with every mark; a move cut off after each step, or done again in a second tab, ends well; the second device never says "No subjects yet" while the new term is on its way | TG2 |
| Student, link, route and database | The feed over HTTP, read with `ical.js`: 68 class days in Semester I, a moved class once, no archived subject, nothing of another student; after "Reset link" and "Turn off" the old link gets the same empty 404 as a made-up one | TG11 |
| Timetable, events, Classes and Home, in the browser | A class added in the timetable is on Home, in Classes and in the calendar; a holiday added to the calendar empties that day on all of them (journey 5) | TG12 |
| The move, then January's calendar, in the browser | Journey 16 | TG2, TG12 |
| A link made and fetched, in the browser | Journey 7 | TG11 |
| The kept pages without a connection | The timetable and the calendar open and take changes in flight mode, and send them later | TG12 |

- Journeys 5, 7 and 16 get the `@smoke` tag, so they run in Chromium on every pull request, not only
  at night (14.2 asks for less).
- Unit tests stay for section 5's rules, where a table of dates is the proof, and most come with the
  draft. A component test is for a state that no journey reaches, such as an error. Nothing gets a
  second test in another layer only to raise a number.
- The coverage gates stay (14.1), and so does every test there is.

---

## Task groups (one PR each, about 400 changed lines excluding tests and generated files)

Every PR follows the Stage 2 routine: the 15.5 gates locally, the PR template, a reviewer pass in a
fresh context, its rows in `docs/traceability.md`, the maps in the same PR, and a changeset when a
student can see the change. A group that grows well past 400 lines is split into parts. Each merge
shows on https://attendo-staging.vercel.app; production changes only with a release.

**TG1 `docs/stage3-plan`: save the plan**
- Files: this plan; the CLAUDE.md map row.
- Proof: docs only, reviewed in the PR, merged once the Owner approved.

**TG2 `feat/stage3-semester-move`: moving to the next semester** (wave 1)
- IDs: ACAD-F-002, ONB-F-003 (reused), 14.2 (journey 16, its first half); D1; clarifications m, n,
  o, t.
- Files:
  - `packages/core/src/academics/semester-move.ts`, from pull request 13: when it's offered, for
    which term, and what is archived;
  - `features/academics/`: the programme's published terms, with their names and sessions, as shared
    data of their own. The shapes that are there stay, so an open tab of 0.2.0 and the new release
    don't throw each other's offline copy away (`SHAPE`);
  - there too: the flow in Settings › Academics, with onboarding's subjects step and its
    `changeSemesterAction`; one device transaction that adds what is missing and archives
    (`subject-store.ts`); a screen that finds only archived subjects asks for the student's term
    again before it calls the list empty, since another device may have moved on;
  - the card at the top of Home, a link to that flow, and "Later";
  - the stage's test students.
- Proof: core's vectors (not on 17 Dec, offered on 18 Dec 2026; "Later" for 3 days); the integration
  test above; journey 16's first half with the clock at 18 Dec 2026, 9:00 in India: the card, the
  seven courses offered checked, the marks still there.
- As built: the move, and "Later", have a store of their own (`semester-move-store.ts`), a chunk
  that loads after the page. Pull request 13's rule for which subjects are archived was one line, so
  the store has it, and core has only when the move is offered, for which term, and "Later".
- After it merges: the short test on staging, and a card to the Owner, "Release the semester move as
  0.2.1?" (D1).

**TG3 `feat/stage3-core`: the rules of 5.4 and 5.5** (wave 1)
- IDs: 5.4, 5.5, TT-F-001, CAL-F-001, CAL-F-002, HOME-F-002, HOME-F-003, TT-401, CAL-411; D2;
  clarifications a, b, c, d, e, f, h, i.
- Files in `packages/core/src/`, from pull request 13 and moved onto `dates/local.ts`:
  - `timetable/`: a slot's checks, the slots of a day, overlaps, the next class;
  - `calendar/`: which events a student sees, class days, the day's plan, the mascot line, the
    month's grid, the tints, the next exams;
  - `dates/day-strip.ts` learns the calendar's range, as an optional argument that Classes passes
    from TG9 on; there is no second one.
- Proof: 68 and 70 from the seed files; every row of 5.5's table of lines on seed dates; a Saturday
  class (D2); an own holiday; the minute a class ends. 95% coverage.

**TG4 `feat/stage3-db`: the tables and the feed's function** (wave 1)
- IDs: 6.4 to 6.8, 4.4.2, 4.4.5, 4.4.6, CAL-F-010 (2, 7), HOME-F-002, SEC-S-003, SEC-S-007,
  SEC-S-023, TT-401, CAL-411.
- Files, in one migration, since both functions of sync change for each new table:
  - `timetable_slots` and `personal_events` with the 4.4.2 columns, triggers, indexes and checks,
    select-only on one's own rows; `subject_id` restricts deletes. A helper each, and their
    branches in `sync_apply_op` and `sync_pull`. A slot's subject must be the caller's. Times travel
    as `HH:MM`;
  - `home_layout`'s fields are checked as the app's schema does (STATUS, open issue of Stage 1 TG5);
  - `ical_tokens`: own rows only, and the hash can be written but not read back;
  - `ical_feed(p_token_hash)`: security definer, for `anon`. It answers with one JSON value (the
    Data API cuts lists at 1,000 rows), only for the current term, and notes `last_used_at`. It
    joins `health()` on the reviewed list of `000_rls_coverage.test.sql`. It hands out rows; which
    events and days count for the student stays core's rule, so there is one of it;
  - the database types and `packages/db/src/schemas/` for the two rows.
- Proof, in pgTAP: own rows, another student's, a visitor's and every role; each refusal with its
  code; replays, the later edit, paging through five tables; the feed for a right hash, a wrong one
  and a replaced one, without archived subjects, drafts or another college's events; deleting an
  account removes everything.
- The deployed 0.2.x keeps working on the new schema: it skips tables it doesn't know.

**TG5 `feat/stage3-ui-kit`: the components still missing** (wave 1)
- IDs: 9.2, 9.6, 9.8, A11Y-N-001, A11Y-N-002, DS-U-001; clarification k.
- Files in `packages/ui/src/components/`, each with stories for every state: a select field and a
  time field (the browser's own controls in TextField's look), the week grid, the month grid, and
  the tints and dots by kind that the month and the strip of days share.
- The kinds use the colours there are, as a tint behind `--ink` text, and every kind has an icon or
  a word beside it: never colour alone (9.2).
- Proof: contrast of every tint in both themes; the story checks with axe and new baselines; the
  month by arrow keys; 44 px targets.

**TG6 `feat/stage3-device-data`: what the screens read and write** (wave 2)
- Needs: TG2 (the term's session), TG3, TG4.
- IDs: 4.4.1 to 4.4.10, 4.6, PERF-N-008, SEC-S-007, HOME-F-003; clarifications a, h, l.
- Files:
  - `packages/sync`: both tables, version 4 of the device's database, `SYNC_VERSION` 3 with a pull
    cursor of its own, and their rules in the fake server;
  - `features/timetable/` and `features/calendar/`: the stores, the college's events as shared data,
    and hooks for a day's plan and a month's; the mascot line as one component, for Classes and
    Home;
  - `src/lib/`: the address of a day in Classes moves there from `features/attendance/`; both pages
    join the ones kept from the first run (`kept-pages.ts`).
- Proof: the first three rows of the table above. A new device never says "No timetable yet" before
  its first pull has ended, and until the timetable is known Classes and Home look as they do
  without one: they never wait for it, also right after the update to 0.3.0, when that first pull is
  still to come. The tests import both modules through their `index.ts`, so nothing in them is
  unused (knip) before the screens arrive.
- As built: a day's plan and a month's come from one hook, not two. `useStudentDays()` gives what
  core's rules take (`dayPlan`, `mascotLine`, `monthWeeks`, `eventsOn`), and `useDaysSoFar()` the
  same for Classes and Home, which never wait. The timetable and the events are known together or
  not at all: a timetable without the holidays would name classes that don't take place. Marks and
  classes hang on a subject alike, so their stores share what follows them (`lib/sync/`).

**TG7 `feat/stage3-timetable`: the weekly timetable** (wave 3)
- Needs: TG5, TG6.
- IDs: TT-F-001, 5.4, TT-401, 9.12, A11Y-N-001; clarifications j, k, l.
- Files: `features/timetable/components/`: the week, and the sheet to add, change and delete a
  class; `src/app/app/timetable/page.tsx`. The sheet opens on the day shown, at the time its last
  class ends, since a week is typed in one go.
- Proof: `e2e/journey-timetable.spec.ts` starts journey 5: a week typed in, the overlap warning
  that still lets the class be saved, a Saturday class that brings its column, a class moved and
  deleted. An end before the start says TT-401; the four states of 9.12; axe in both themes; the
  page's own part stays under 60 KB.

**TG8 `feat/stage3-calendar`: the month and one's own events** (wave 3)
- Needs: TG5, TG6.
- IDs: CAL-F-001, CAL-F-002, CAL-411, 9.12, A11Y-N-001; D5; clarifications h, j, l.
- Files: `features/calendar/components/`: the month with its legend, a day's agenda (classes, then
  events, each labelled as the college's or the student's own), and the event's sheet;
  `src/app/app/calendar/page.tsx`. "Mark attendance" opens that day in Classes.
- Proof: `e2e/journey-calendar.spec.ts`: an own exam over the end of a month added, changed and
  deleted, and the way from a day to Classes. A Semester II student sees no row meant for Semester
  VI; the college's events can't be changed; an end before the start says CAL-411; axe; the
  keyboard.

**TG9 `feat/stage3-classes`: Classes follows the day** (wave 3)
- Needs: TG5, TG6.
- IDs: 8.4 (order, times, fold, tints, dots), 5.5 (strip), HOME-F-002 (today's status), HOME-F-003,
  ATT-F-020, PERF-N-004, PERF-N-010; D2, D3; clarifications b, c, d, i.
- Files: `features/attendance/`: `class-rows.ts` takes the day's plan, the strip its tints and dots,
  Swipe its stack, the attendance card its line.
- Proof: the order and the fold on an ordinary day, a holiday, a Saturday with a class, and without
  a timetable; Undo brings a subject back to its place in the stack; "All caught up!"
  goes by the stack. Stage 2's journeys pass with one change: the strip now names a day's event, so
  14 Sep is also Ganesh Chaturthi. A tap on a mark still shows at once.

**TG10 `feat/stage3-home`: "Next class", "Exams" and choosing cards** (wave 3)
- Needs: TG2, TG6.
- IDs: HOME-F-002, HOME-F-003, HOME-U-001, 5.4 (next), PERF-N-001, PERF-N-003, PERF-N-005;
  clarifications e, f, g.
- Files: the two cards in `features/calendar/components/`; Home's page, its header's line and "Edit
  Home" in `src/app/app/`.
- Proof: "Now" turns into "Next" and then "No more classes today" as a held clock moves; a card
  hidden on one device is hidden on the other, and never flashes; Home's numbers show within a
  second on a later visit; the shell stays under 220 KB (162.7 today).
- As built: the student's choice has a copy in the browser beside the theme's (`lib/appearance/`),
  which the pre-paint script turns into the cards' places, so a hidden card isn't there even for the
  first paint. The copy says whose it is, for two students on one browser. "Edit Home" comes once
  the page has read the student's row: before that a change would save over what they have on other
  devices. Settings, Appearance had that flaw since Stage 1, and waits in the same way now
  (`use-preferences.ts`). One exception to clarification g: a new device can't know the choice before its first
  pull, and until then it shows the attendance card, without a number, also to a student who hides
  that one. It has Home's largest text, which would otherwise come as late as the pull (PERF-N-001).
  Home's parts slide out of each other's way through one hook (`useSlideBelow`), and what arrives
  together moves the page once. Home's first load is 204.6 KB; its numbers came after 0.77 s on a
  slowed phone, 0.74 s before the cards (the middle of 20 visits each).

**TG11 `feat/stage3-feed`: the calendar link** (wave 2)
- Needs: TG3, TG4; `ICAL_TOKEN_PEPPER` in Vercel before its first push, or its preview can't build.
- IDs: CAL-F-010, CAL-412, SEC-S-007, SEC-S-017, SEC-S-018, SEC-S-024, ADR-0011; D4; clarifications
  p, q, r, s.
- Files:
  - `packages/core/src/calendar/ical/`, from pull request 13, without reminders; its tests that read
    a feed with `ical.js` move to `apps/web`;
  - `src/server/ical/` (the token and its hash) and the route: it checks the token's shape, counts
    the request, hashes, and calls `ical_feed` as a visitor, never with the service role;
  - Settings › Calendar sync: create, copy, add, reset, turn off, and how often calendars refresh.
    The link shows once. The actions write the student's own row with their own session;
  - the scrubber takes a feed's token out of whatever goes to Sentry, `contexts` included, and also
    from the encoded address in Google's link; the log names the route only;
  - `ICAL_TOKEN_PEPPER` becomes required, with a made-up value in `playwright.config.ts`,
    `vitest.config.ts`, the integration set and `nightly.yml`; `env-schema.test.ts` takes another
    name as its example of an optional one.
- Proof: the integration test above; `e2e/journey-feed.spec.ts` (journey 7); one hour's 61st request
  with a limiter that keeps time itself; an error in the route reaches Sentry without the token;
  `api.spec.ts`'s "404 until Stage 3" becomes the test of a made-up link; `security.spec.ts` has the
  feed answer any origin with `Access-Control-Allow-Origin: *`, the one exception of SEC-S-017.

**TG12 `test/stage3-journeys`: the journeys through all of it** (wave 4)
- Needs: TG2, TG7 to TG11.
- IDs: 14.2 (journeys 5, 16), 4.8, PERF-N-005.
- Files: the rest of journey 5 (Home, Classes and the calendar follow the timetable, with the clock
  held at a class, between two and after the last; a holiday added empties the day on all three),
  journey 16's second half (on 4 Jan 2027 Classes says "Classes start today. New semester, fresh
  streak."), the two pages in `offline.spec.ts`, and the nightly speed check with a full timetable.
- Proof: green in Chromium on the pull request, and in all four browsers in a nightly run on its
  branch, before it merges.
- As built: `integration/home.test.ts` too has Home's cards follow what the student's other device
  does to the timetable and the calendar. In January nothing is marked: the server goes by its real
  clock and refuses a day that is still to come (ATT-301).

**TG13 `feat/stage3-landing`: the timetable on the landing page** (wave 4)
- Needs: TG7 to TG11.
- IDs: 10.1, PERF-N-006, PUB-N-013.
- Files: the section's picture in both themes (`landing-pictures.spec.ts`), without its "Arrives in
  a later update"; the pictures of Classes again, now in class order; `/help`: how to add the
  timetable, move to the next semester and get the calendar link.
- Proof: Lighthouse on `/` at 95 or more; no layout shift; no text left that calls this stage's
  features "later".

**TG14 `docs/stage3-close`: evidence and the Owner's test**
- Files: `stage-03-evidence.md`; every Stage 3 ID in `docs/traceability.md`; the threat model (the
  link as a key, who sees it, what Google gets, and Vercel's own request log, which shows a link's
  address) and its review-log line; `docs/architecture.md`; ADR-0011's lines on reminders and
  `TZID`; the version PR for 0.3.0; pull request 13 closed, with a note where each part went.
- The Owner's test on staging, about 20 minutes:
  1. on a phone, sign in with an account in Semester I and move to Semester II from Home's card;
  2. type in a week of classes, one of them on a Saturday; see "Next class" on Home;
  3. in Classes, see the day's subjects first, in order, and Swipe ask only for those;
  4. in the calendar, add an exam and a day off, and see that day without classes;
  5. in flight mode, move a class; reconnect, and see it on the laptop;
  6. on the laptop, create the calendar link, open it, and import the file into Google Calendar;
     reset the link and see the old one stop.
- On "accepted": release 0.3.0 (15.7). Then the Owner presses "Add to Google Calendar" on the real
  site, and the screenshot goes into the evidence (D4).

---

## Owner steps

| When | Step |
|---|---|
| Done, 31 Dec 2026 | Approved this plan |
| Now, for Stage 2 | Its test, then the backups and release 0.2.0: every merge of Stage 3 waits for them |
| Before TG11 | Paste `ICAL_TOKEN_PEPPER` in Vercel, one value for Preview and another for Production, each from `openssl rand -base64 48` on your computer (`docs/runbooks/rotate-secrets.md`). Claude opens the page and says when |
| After TG2 | Move a test account to Semester II on staging, about five minutes, then a word on releasing it as 0.2.1 (D1) |
| After TG14 | The test above |
| After release 0.3.0 | "Add to Google Calendar" on a computer (D4) |

## Exit gates and where they're proven

| Gate (18) | Proven in |
|---|---|
| E2E journey 5 passes | TG12 |
| E2E journey 7 passes | TG11 |
| E2E journey 16 passes | TG2 (the move), TG12 (January's calendar on Classes) |
| The feed validates in Google Calendar (manual, with a screenshot) | The import in TG14's test, the subscription right after the release (D4) |

All three journeys run again in the nightly run, in four browsers, which the Release workflow
repeats.

## Risks

- **Side by side means clashes.** Two groups can each be right and wrong together, and `main`
  accepts a branch that hasn't taken in the last merge. So merges go one at a time, each after a run
  on top of `main`, and TG12 tests the whole.
- **The link is a key.** Whoever has it reads the student's name, timetable and events. It is
  shown once, stored only as a hash, and kept out of our own logs and Sentry. Vercel's request log,
  which only the Owner's account can open, does show it. "Reset link" ends it.
- **Google is slow.** It fetches a subscribed calendar when it likes, often once a day. The screen
  says so, and Attendo itself stays the place for today's classes.
- **A timetable that isn't there.** Many students may never type one in. Every screen therefore
  works without it as it does today, and that is tested with Stage 2's journeys.
- **Old and new versions at once.** An open tab of 0.2.x skips the new tables but moves its own
  cursor past them. The new version has a cursor of its own, as in Stage 2, and TG6 tests both.
- **Budgets.** `/sign-up` is at 149.9 of 150 KB, and a new chunk can regroup the shared ones. Sheets
  and both pages load on their own; if a page still goes over, I stop and ask with the report (0.5).
- **The free database.** A full timetable is about 20 rows a student and a semester's events a few
  more: well under 1 MB for 100 students. Google asking once a day per student is far below every
  free limit.

## Verification

- Every PR: the 15.5 gates pass locally, then in CI, the integration set included; the reviewer pass
  is clean.
- End of stage: on a fresh clone, `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `supabase start`, `supabase db reset`, `supabase test db`, `pnpm --filter
  @attendo/web test:integration`, `pnpm build`, then the full Playwright set. After that, the
  preview's Lighthouse run is green, a Release dry run passes, and staging passes the Owner's test
  on a real phone.
