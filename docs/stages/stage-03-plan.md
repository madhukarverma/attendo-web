# Stage 3 plan: Timetable and calendar (release 0.3.0)

- Status: Drafted by the Agent on 10 Dec 2026. On 10 Dec the Owner asked for every decision to be
  taken without asking for approval, and for the stages to be built in parallel. So every decision
  below takes the recommended option, and work starts with the parts that depend only on Stage 0's
  planned interfaces. The Owner can revisit any decision at the Stage 3 UAT.
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 3 adds the weekly timetable, the academic calendar, personal events, the calendar feed, the
semester move, the Home "Next class" and "Exams" cards, the day strip tints and the mascot lines
(spec 18, Stage 3). It sits on Stage 0 (monorepo, `packages/core`, base schema, web skeleton,
proxy, `/api/ical/[file]` placeholder), Stage 1 (academics tables and seed, the sync engine, the app
shell, Settings) and Stage 2 (Classes and its day strip, Home v1). Those stages are being built at
the same time, so this plan splits Stage 3 into the pure domain rules, which can be built and
proven now, and the parts that wire them into the database and the app, which follow once the
stages below them merge.

Sources read: spec 0.2 to 0.6, 3.3, 4.2 to 4.6, 5.1 (vector style), 5.4, 5.5, 5.9, 6.0 to 6.9,
8.2 (ONB-F-003, ACAD-F-002), 8.3, 8.4, 8.5, 8.12, 9.12, 14.1 to 14.3, 17, 18 (Stages 0 to 4); the
Stage 0 plan (TG6 `Clock` and IDs, TG9 base schema, TG10 to TG12 web routes); the seed files.
The two class-day vectors (68 and 70) were checked against the seed calendars before any code.

Shared code: the Stage 4 thread owns `packages/core/src/groups/` (5.9 changes and the class group
step of the effective timetable). The Stage 5 thread owns `packages/core/src/notifications/`.
Both import the timetable shapes from `packages/core/src/timetable/types.ts` (agreed on 10 Dec).

---

## Decisions (taken as recommended, spec 0.5 and 0.6)

**D1. Time zones in `packages/core`.** Core may import only `zod`, `date-fns` and `uuid` (4.5),
so `@date-fns/tz` is out. Dates are ISO strings (`yyyy-MM-dd`), times are `HH:mm`, and the two
time-zone conversions (an instant to the institution's wall clock, and back for the feed) use the
built-in `Intl` API. Nothing assumes Asia/Kolkata (ACAD-F-001); tests also cover New York on both
sides of a daylight-saving change.

**D2. Copy stays out of core.** All words live in `apps/web/messages/en.json` (4.7). Core returns
what to say: the mascot line returns a case and its values (`{ case: 'exam', title, day: { x, y } }`),
validators return error codes (`TT-401`, `CAL-411`), and the feed builder takes the calendar name,
summaries and descriptions from the caller.

**D3. Extra classes on non-class days.** The feed and the day view list regular classes only on
class days (5.5), but a class group's extra class is kept on any day, because a class rep
scheduled it for that date on purpose (a Saturday make-up class, for example). Cancelled classes
stay in the day view with their label and are skipped by "Next class" and the feed.

**D4. Ties between events.** The mascot line and the day agenda sort by the 5.5 priority, then the
earlier start, then the shorter span, then the title. The "upcoming" line takes the nearest event,
then the higher priority. The day tint is the highest-priority event kind, else "weekend".

**D5. Whose holidays count.** `isHoliday` and `isClassDay` count holidays from every event the
student sees: official, class group and personal (a personal "holiday" is a day the student marks
as off). Only official events set the session bounds (classes start, classes end, last exam).

**D6. Feed contents.** Classes are timed events in UTC with the institution zone as
`X-WR-TIMEZONE` (RFC 5545 doesn't allow `TZID` on UTC times). Calendar events are all-day events
with an exclusive end. A reminder is a timed event with no end (it ends when it starts) and a
display alarm at `PT0M`. Reminders already done are left out. The calendar also sets `NAME`
(RFC 7986) next to `X-WR-CALNAME`.

**D7. Where the feed token is written.** The token's hash needs the server-only
`ICAL_TOKEN_PEPPER`, so "Create my calendar link", "Reset link" and "Turn off" are server actions
that run with the user's session and write the user's own `ical_tokens` row (RLS: own rows, 6.7).
The feed route never sees the service role (rule 0.4.4): it hashes the token and calls
`ical_feed(p_token_hash)`.

**D8. "Later" on the semester move card.** Stored on the device (the local Dexie key-value
store), so it hides the card for 3 days on that device. No new column for a snooze.

**D9. Displayed times.** 12-hour `h:mm a` everywhere (0.6), including the overlap warning
("Overlaps with DSA 10:00 AM to 11:00 AM"); the spec's "10:00 to 11:00" is read as an example of
the sentence, not of the time format.

**D10. One pull request for the domain rules.** This session can push only one branch, so TG1 to
TG5 go in one PR, as three commits: the plan, the 5.4, 5.5 and ACAD-F-002 rules (TG2 to TG4, which
share one test-support loader), and the feed builder. TG6 onwards get a PR each.

### Spec clarifications

- a. The ONB-F-003 subjects step (courses checked except project work, one picker per elective
  slot) is a pure function in `packages/core/src/academics/course-choices.ts`, shared by
  onboarding (Stage 1) and the semester move. If Stage 1 lands its own, the two merge into one.
- b. Settings › Academics › "Move to the next semester" follows the same offer date as the Home
  card, without the 3-day snooze.
- c. Group slots whose course isn't one of the student's subjects are left out of the effective
  timetable (Stage 4 owns that step).
- d. Day strip range: when the session has no `classes_start` or no end, the term's own
  `starts_on` and `ends_on` stand in.
- e. The "Exams" card includes exams and deadlines already running, at "0 days".
- f. The feed range follows the student's current term: after the semester move it switches to the
  new term (ACAD-F-002 effects).

---

## Task groups

Every PR runs the 15.5 gates locally, fills in the PR template, names the requirement IDs in its
test names (0.3), and updates the `CLAUDE.md` map when it adds a folder or key file.

**TG1 `docs/stage3-plan`: this plan** (in the domain PR, D10)
- Files: `docs/stages/stage-03-plan.md`, STATUS.md Stage 3 row, `CLAUDE.md` map rows.
- Proof: docs only.

**TG2 `feat/stage3-core-timetable`: 5.4 rules** (in the domain PR)
- IDs: TT-F-001 (rules), HOME-F-002 (Next class), 5.4, TT-401.
- Files: `packages/core/src/dates/` (ISO dates, local times, `Intl` zone conversion);
  `packages/core/src/timetable/` (`types.ts`, `slots.ts`: `validateSlotTimes`, `slotsOn`,
  `overlaps`, `findOverlaps`, `personalDay`, `visibleWeekdays`; `next-class.ts`: `nextClass`).
- Proof: unit tests for on(date) order, overlap edges, the TT-401 cases, "Now" and "Next" at
  mocked times, cancelled classes skipped.

**TG3 `feat/stage3-core-calendar`: 5.5 rules** (in the domain PR)
- IDs: CAL-F-001, CAL-F-002 (validation), HOME-F-002 (Exams), HOME-F-003, 5.5, CAL-411.
- Files: `packages/core/src/calendar/` (`events.ts`: validation, priority, `eventsOn`,
  `visibleEvents`; `class-days.ts`: `sessionBounds`, `classDayCalendar`, `countClassDays`;
  `day-strip.ts`: range and day tints; `mascot-line.ts`; `upcoming.ts`; `month-grid.ts`).
- Proof: the two seed vectors (68 class days in the July 2026 session, 70 in January 2027), every
  mascot-line case on seed dates, audience filtering (Semester II never sees the Semester VI rows),
  tints, the 14-day Exams card.

**TG4 `feat/stage3-core-semester-move`: ACAD-F-002 rules** (in the domain PR)
- IDs: ACAD-F-002, ONB-F-003 (shared rule).
- Files: `packages/core/src/academics/` (`types.ts`, `course-choices.ts`, `semester-move.ts`).
- Proof: offered from 18 Dec 2026 and not on 17 Dec; the 14-day rule; "Later" for 3 days;
  CA710, CA712, CA714, CA716, CA718, CA702 and CA704 offered checked; only the old term's
  subjects archived.

**TG5 `feat/stage3-core-ical`: the feed builder** (in the domain PR)
- IDs: CAL-F-010 (items 1, 3 and 4), ADR-0011.
- Files: `packages/core/src/calendar/ical/` (`text.ts`: escaping and 75-octet folding;
  `feed.ts`: `buildFeed`, `feedUid`; `occurrences.ts`: `feedRange`, `classOccurrences`;
  `links.ts`: `tokenFromFeedFile`, `feedLinks`). `ical.js` 2.2.1 as a dev dependency of
  `packages/core` (3.3: feed parsing tests only), recorded in ADR-0021.
- Proof: the feed parses with `ical.js`; UTC times; exclusive all-day ends; the 0-minute alarm;
  stable, unique UIDs; CRLF and folding; 68 class occurrences over the July 2026 term.

**TG6 `feat/stage3-db`: tables, feed RPC and pgTAP** (after Stage 0 TG9 and Stage 1)
- IDs: CAL-F-010 (items 2, 6 and 7), 6.4, 6.5, 6.7, 6.8, SEC-S-003.
- Files: one migration:
  - `timetable_slots` and `personal_events`, synced (4.4.2 columns, the `updated_at` and
    `sync_seq` triggers, `(user_id, sync_seq)` index, checks: `starts_at < ends_at`,
    `ends_on >= starts_on`, text limits, personal kinds only);
  - both tables added to `sync_push` and `sync_pull` (Stage 1);
  - `ical_tokens` with own-row RLS;
  - `ical_feed(p_token_hash text)`: `SECURITY DEFINER`, `search_path = public`, granted to
    `anon` only. It returns the matching user's display name, institution zone, current term and
    the feed rows, and updates `last_used_at`. An unknown hash returns no rows.
- Proof: pgTAP for every policy (owner, other user, anon), the RPC (right token, wrong token, no
  service role needed, `last_used_at` updated, archived subjects' slots left out), the checks.

**TG7 `feat/stage3-sync`: Dexie tables** (after Stage 1)
- IDs: 4.4.1.
- Files: `packages/sync`: the two tables in the Dexie schema, outbox and pull handlers.
- Proof: sync unit tests (90% gate) for create, edit, delete and pull of both tables.

**TG8 `feat/stage3-web-timetable-calendar`: screens** (after Stage 0 TG10, Stage 1 shell)
- IDs: TT-F-001, CAL-F-001, CAL-F-002, TT-401, CAL-411.
- Files: `apps/web/src/features/timetable/` (week grid, slot sheet with the overlap warning) and
  `features/calendar/` (month grid with the legend, day agenda, personal event sheet); routes
  `/app/timetable` and `/app/calendar`; strings in `en.json`; loading, empty, error and content
  states (9.12).
- Proof: hook and component tests (70%), Storybook stories, axe in both themes, journey 5.

**TG9 `feat/stage3-web-feed`: Calendar sync** (after TG6, Stage 0 TG11 and TG12)
- IDs: CAL-F-010, CAL-412, SEC-S-017, SEC-S-018 (iCal limit).
- Files: `apps/web/src/server/ical/` (token: 32 random bytes, base64url; HMAC-SHA256 with
  `ICAL_TOKEN_PEPPER`); the `/api/ical/[file]` handler (404 with no detail for a bad token, the
  60 per hour Upstash limit, `Content-Type: text/calendar; charset=utf-8`,
  `Cache-Control: private, max-age=900`, GET without credentials); Settings › Calendar sync with
  "Copy link", "Add to Google Calendar", "Add to Apple Calendar or Outlook", "Reset link",
  "Turn off", "Include reminders" and the refresh note.
- Proof: unit tests for the token and handler; journey 7 (create, fetch, parse, revoke, 404); the
  Google Calendar check by hand, with a screenshot in the evidence file.

**TG10 `feat/stage3-web-home`: Home cards, tints, mascot lines, semester move** (after Stage 2)
- IDs: HOME-F-002 (Next class, Exams), HOME-F-003, ACAD-F-002, the day strip tints (8.4).
- Files: Home cards; the mascot line above the cards and on Classes; the day strip tints and dots;
  the semester move card, flow (reusing the onboarding screens) and Settings action.
- Proof: component tests; journeys 5 and 16 (clock 2026-12-18, then 4 Jan 2027).

**TG11 `docs/stage3-close`: evidence and UAT**
- `docs/stages/stage-03-evidence.md`: journeys 5, 7 and 16, the Google Calendar screenshot, the
  coverage report. STATUS.md, traceability rows, changeset for 0.3.0.
- UAT (you): add a week of classes, see "Now" and "Next"; add an exam; subscribe Google Calendar to
  your link; reset it and see the old one stop; on a staging clock of 18 Dec, move to Semester II.

---

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journey 5 (timetable, "Now" and "Next" at a mocked time) | TG8, TG10 |
| E2E journey 7 (calendar feed: create, fetch, parse, revoke, 404) | TG9 |
| E2E journey 16 (semester move, then the January 2027 calendar on Classes) | TG10 |
| The feed validates in Google Calendar (manual, screenshot) | TG9, recorded in TG11 |
| Core coverage 95% | TG2 to TG5 (100% at the time of writing) |

## Risks

- **Parallel stages:** `packages/core`'s scaffold (package.json, vitest config, index) is also
  written by Stage 0 TG6 and other stages. The merge keeps TG6's files and re-adds this stage's
  exports and test-only ESLint allowances.
- **Google Calendar refresh:** Google polls subscribed feeds every 8 to 24 hours, so the manual
  check needs a day. The note under the buttons says so (CAL-F-010 item 8).
- **Advisories:** `pnpm audit --audit-level=high` currently fails on `main` because of
  `cross-spawn` 7.0.6 under ESLint (fixed in 7.1.x). That's a Stage 0 fix (Dependabot or a pnpm
  override), not part of this stage.

## Verification

- Domain PR: `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`,
  `pnpm test` (core at 100% lines and branches), `pnpm knip`.
- End of stage: the above plus `supabase test db`, `pnpm build`, journeys 5, 7 and 16 on
  Chromium and WebKit, and the Google Calendar check.
