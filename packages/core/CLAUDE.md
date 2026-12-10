# packages/core

Pure TypeScript domain logic (spec section 5). No React, no I/O: source files may import only
`zod`, `date-fns` and `uuid` (spec 4.5, enforced by the boundaries lint rule). Every rule's test
vectors from the spec appear verbatim in the tests, and test names carry the requirement ID or
the spec section. Coverage gate: 95% lines and branches (spec 14.1).

| File | What's inside | Open it when |
|---|---|---|
| `src/index.ts` | The only public entry; everything the app uses is re-exported here | Adding or finding an export |
| `src/attendance/summary.ts` | 5.1 formulas: tally, percent, on track, can skip, needed, course outlook, overall percent, `EPSILON` | Any attendance number |
| `src/attendance/display.ts` | 5.1 display rules (percent rounding, status line, outlook) and the 9.2 tone | What a percent or status line shows |
| `src/attendance/marking.ts` | ATT-F-010, 011, 012: tap again clears, ×2, which dates can be marked (ATT-301, ATT-302) | Marking behaviour |
| `src/attendance/undo.ts` | ATT-F-030 undo history (50 entries, shared by both modes) | Undo |
| `src/attendance/swipe.ts` | ATT-F-020 commit thresholds, projection, stamp preview, keyboard | Swipe mode |
| `src/attendance/memo.ts` | PERF-N-016 memo keyed by data version | Caching summaries |
| `src/academics/short-name.ts` | 5.2 `shortName` and `isLab` | Subject short names |
| `src/settings/nickname.ts` | 5.3 `nickname` | Greeting name |
| `src/home/greeting.ts` | HOME-F-001 greeting by time of day | Home header |
| `src/mascots/mood.ts` | 9.7 Pentose and Phosphate moods | Mascot faces |
| `src/dates/local.ts` | `IsoDate`, today and wall-clock time in the institution's time zone, `addDays` | Any date or time maths |
| `src/text/graphemes.ts` | Character counting by grapheme, so any script cuts cleanly | Cutting or counting names |

Commands (from this folder): `pnpm test` (Vitest with coverage), `pnpm lint`, `pnpm typecheck`.
