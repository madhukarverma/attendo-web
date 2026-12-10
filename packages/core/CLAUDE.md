# packages/core

Pure TypeScript domain rules from spec section 5. No React, no I/O, no clock reads: callers pass
`today` (a `yyyy-MM-dd` date in the institution's time zone) or `now` (epoch milliseconds from the
`Clock`). Imports are limited to `zod`, `date-fns` and `uuid` (spec 4.5, enforced by ESLint).
Coverage gate: 95% lines and branches (spec 14.1).

| File                       | What's inside                                                                      | Open it when                       |
| -------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------- |
| `src/index.ts`             | The only public entry                                                              | Exporting something new            |
| `src/tasks/local-date.ts`  | `yyyy-MM-dd` dates: add days, ISO weekday, Monday weeks, date in a time zone       | Any date-only arithmetic           |
| `src/tasks/habits.ts`      | 5.8 habit streaks, checklist days, week dots, Home checklist card, Base mood (9.7) | Checklist tab, Home checklist card |
| `src/tasks/board.ts`       | 5.8 board moves, keyboard drag targets, "Next", overdue, Home board card           | Board tab, Home board card         |
| `src/tasks/reminders.ts`   | 5.8 agenda groups and sort order, Home reminders card                              | Reminders tab, Home reminders card |
| `src/tasks/schemas.ts`     | Zod input rules for habits, columns, cards and reminders (6.4 limits)              | Task forms, sync validation        |
| `src/focus/settings.ts`    | 5.7 defaults and ranges, tolerant read of `focus_settings`                         | Timer settings                     |
| `src/focus/timer.ts`       | 5.7 timer state machine: start, pause, settle, reset, skip, restore                | Timer tab, Home focus card         |
| `src/focus/summary.ts`     | 5.7 summary: minutes, streak, last 7 days, by subject; recent sessions             | Stats tab, Home focus card         |
| `src/focus/csv.ts`         | Focus sessions as CSV, and the SEC-S-016 cell guard                                | Any CSV export                     |
| `src/syllabus/coverage.ts` | Units covered per course and the overview totals                                   | Syllabus tab, subject page         |
| `test/`                    | One Vitest file per source file; names carry the requirement IDs                   | Proving a rule                     |

Commands: `pnpm --filter @attendo/core test` (with coverage), `typecheck`, `lint`.
