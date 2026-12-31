# packages/core (`@attendo/core`)

Pure TypeScript domain logic (spec 4.2, section 5): no React, no I/O, no Node or browser globals.
Apps import it by name (`@attendo/core`); `exports` points at `src/index.ts`, so there's no build
step.

## Files

| File | What's inside | Open it when |
|---|---|---|
| `src/index.ts` | The public entry: everything other code may import | Adding or renaming an export |
| `src/clock.ts` | `Clock`, `systemClock`, `fixedClock()`, `TEST_NOW` (spec 14.3) | Anything that reads the time, a time-dependent test |
| `src/ids.ts` | `ID_NAMESPACE`, `newId()` (UUID v7), the v5 natural-key helpers, `userPreferencesId()` (spec 4.4.3) | Creating a row ID, a synced table with a natural key |
| `src/academics/types.ts` | Pack row shapes (6.2) in camelCase | A rule needs a course, slot, term or institution |
| `src/academics/short-name.ts` | `shortName`, `isLab` (5.2) | Subject short names, the lab test |
| `src/academics/semester-move.ts` | From which day the next semester is offered, to which term, and how long "Later" lasts (ACAD-F-002) | The move to the next semester |
| `src/dates/local.ts` | ISO dates and `HH:MM` times: the date and time in the college's zone (0.6), their checks, adding and counting days, the weekday, the college's weekend | Anything that needs "today" or "now", or takes a date or a time |
| `src/dates/day-strip.ts` | The days Classes offers, from the college's calendar or the term's dates (5.5) | The day strip, the date picker's limits |
| `src/timetable/slots.ts` | A class's checks (TT-401), the timetable's slots, a weekday's in order, overlaps, the days the week shows (5.4, TT-F-001) | The timetable page, its form |
| `src/timetable/day-classes.ts` | With a day's classes: the next one (5.4), the order and the fold in Classes (8.4), how many are marked | "Next class" on Home, Classes, the attendance card's line |
| `src/calendar/events.ts` | Which of the college's events a student sees, a day's agenda in 5.5's priority, an own event's checks (CAL-411, CAL-F-002) | The calendar's events, their form |
| `src/calendar/class-days.ts` | When classes and the semester start and end, days off (5.5) | The strip's tints and range |
| `src/calendar/day-plan.ts` | `dayPlan`: a date's classes, or why it has none (5.4, 5.5). The one place that knows; never ask the timetable or the holidays by themselves | Any screen or feed that shows a day's classes |
| `src/calendar/mascot-line.ts` | Which line stands above Home's cards and in Classes (HOME-F-003); the words are the app's | The mascot line |
| `src/calendar/month.ts`, `src/calendar/upcoming.ts` | The month's weeks, tints and dots (CAL-F-001); the exams and deadlines of the next 14 days (HOME-F-002) | The month calendar, Home's "Exams" card |
| `src/checked.ts` | What a form's check gives: the fields, or what's wrong with each | A new form's check |
| `src/attendance/summary.ts` | 5.1's numbers per subject, the overall percent, `EPSILON` | A percent, "can miss", "attend the next", lectures left |
| `src/attendance/display.ts` | How they read: rounding, the status line, the outlook, on track, close or below (9.2) | Any place that shows a percent or a status |
| `src/attendance/marking.ts` | Tapping a status, ×2, which days can be marked (ATT-F-010 to 012) | Marking, ATT-301, ATT-302 |
| `src/attendance/swipe.ts` | Swipe mode: which mark a drag, a flick or a key makes, and which way a card leans (ATT-F-020) | Swiping in Classes |
| `src/attendance/undo.ts` | The undo history, 50 changes (ATT-F-030) | Undo in Classes |
| `src/attendance/memo.ts` | Summaries memoised by their data (PERF-N-016) | A screen with several subjects |
| `src/home/greeting.ts`, `src/home/nickname.ts` | Home's greeting by the college's time of day (HOME-F-001), the short name in it (5.3), and `initial`, the letter on the avatar | Home's header, greeting a student, the avatar |
| `src/home/layout.ts` | Which cards Home shows and in what order, and what showing, hiding or moving one makes of `home_layout` (HOME-F-002), which also names cards that later stages build | Home's cards, "Edit Home" |
| `src/mascots/mood.ts` | Pentose's and Phosphate's moods (9.7) | A mascot on Home, Classes or a subject page |
| `src/onboarding/institutions.ts` | Active institutions, preselection (ONB-F-001, ONB-F-002) | Step 1, preselecting a sole option |
| `src/onboarding/terms.ts` | Semesters with a published term, the term for a semester (ONB-F-002) | Step 2, which term a student joins |
| `src/onboarding/subjects.ts` | Subject checklist, elective pickers, drafts and their checks (ONB-F-003); one subject's checks and the next colour for the subject form (ONB-F-006, 8.4); the courses a term doesn't have yet, and the subjects that picked ones become (8.4) | Step 3, "Add another subject", adding or editing a subject later |
| `src/onboarding/steps.ts` | The step to resume at (ONB-F-005) | Reloading onboarding |
| `src/auth/password.ts` | Password rules and the strength meter (AUTH-F-001) | Sign-up, reset, AUTH-104 |
| `src/auth/display-name.ts` | Display name rules (AUTH-F-002) | Sign-up, the welcome page |
| `src/text.ts`, `src/text/clean.ts`, `src/text/graphemes.ts` | Code-point length (Postgres `char_length`), and `cleanText`: typed text without what can't be read or kept, such as a NUL; grapheme clusters, and which start with a letter or a digit | Any typed text or length limit, cutting names as a reader sees them |
| `src/test-fixtures/` | For tests only (not exported, not in coverage): `nitt.ts` has NIT Trichy MCA rows, `marks.ts` makes marks, `calendar.ts` reads the college's calendars from the seed files (`turbo.json` has the tests run again when those change) and makes events and classes | Writing a test |
| `src/**/*.test.ts` | Vitest tests next to the code they prove; names carry the spec ID or section | Changing any rule |
| `vitest.config.js` | Reporters and the 95% coverage gate (spec 14.1) | Coverage or test output |

## Rules

- Imports: only `zod`, `date-fns` and `uuid` (spec 4.5, clarification a); tests may also import
  `vitest`. The shared ESLint preset enforces this, including imports by package name.
- Rules take today's date as `YYYY-MM-DD` in the institution's time zone, or a `Clock`; never
  read the time with `Date.now()` or `new Date()` outside `systemClock`. Nothing names NIT Trichy
  (ACAD-F-001): the data decides.
  Tests use `fixedClock()`, which defaults to `TEST_NOW` (2026-09-15T09:00:00+05:30).
- `tsconfig.json` has no Node types, so `process`, `setTimeout` and the like don't type-check here.
  That's why the Vitest config is plain JavaScript: importing `vitest/config` into the TypeScript
  program would pull Node's types in.
- Coverage stays at 95% or more for lines, branches, functions and statements (`pnpm test` fails
  below it).
- Natural-key ID vectors come from Python's `uuid.uuid5`, never from the code under test. Never
  change `ID_NAMESPACE` or a key format: every existing ID would change.
