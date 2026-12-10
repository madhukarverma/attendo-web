# packages/core

Pure domain rules from spec section 5: no React, no I/O, imports only `zod`, `date-fns` and `uuid`
(spec 4.5; tests may also import `vitest` and `ical.js`). Coverage gate 95% (spec 14.1). Copy
never lives here: functions return cases, values and error codes; `apps/web/messages/en.json`
holds the words (spec 4.7).

| Folder | What's inside | Open it when |
|---|---|---|
| `src/dates/` | ISO dates (`yyyy-MM-dd`), local times (`HH:mm`), `Intl` time-zone conversion | Any date or time arithmetic |
| `src/timetable/` | 5.4: `types.ts` (Slot, DayClass, shared with Stages 4 and 5), slots, overlaps, `nextClass` | Timetable editor, Home "Next class" |
| `src/calendar/` | 5.5: event audience and priority, class days, day strip and tints, mascot line, Exams card, month grid | Calendar, Classes day strip, Home lines |
| `src/calendar/ical/` | CAL-F-010 feed builder (RFC 5545), occurrences, token and links | The `/api/ical` route, Settings › Calendar sync |
| `src/academics/` | ACAD-F-002 semester move, ONB-F-003 course choices | Onboarding subjects step, moving semester |
| `src/groups/` | Stage 4, 5.9 and 8.6: join codes, change input and labels, the effective day with followed groups (5.4 step 2), the GRP-F-031 prompt, membership rules and error codes GRP-501 to 508, archiving and the semester move, the k >= 5 teacher view, announcements, reports and moderator actions | Class groups, the day view with group changes, the console Reports section |
| `src/roles/` | Stage 4, section 7: platform roles, console sections per role, role grants, the MFA and 12-hour idle gate | Console navigation, Users section, the proxy |
| `src/text/` | SEC-S-009: link detection for plain-text announcements | Rendering user text |
| `src/test-support/` | Seed CSV loader and helpers for tests only | Writing a test against the seed data |

Each test name carries the requirement IDs it proves (spec 0.3), or the section when there is no
ID (Stage 0 clarification m). Vectors from the spec appear verbatim.
