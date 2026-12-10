# packages/core

Pure TypeScript domain rules (spec 4.2, 4.5): no React, no I/O, no network, no storage. Imports
only `zod`, `date-fns` and `uuid`; tests may import Vitest. Every rule has its spec vectors in a
`*.test.ts` beside it, named with the requirement ID; the coverage gate is 95% (spec 14.1).

Each module is one folder under `src/` with an `index.ts`, imported as `@attendo/core/<module>`.

| Folder | What's inside | Open it when |
|---|---|---|
| `src/friends/` | Friend codes, search input, the send-request decision (the order the RPC copies), friend page sections, the sharing notice (FRN, PRV-P-009) | Friends screens or their RPCs |
| `src/data/` | Export format v1 (`catalogue.ts`), CSV cells and formula guard, `profile.json`, import checks and `planImport`, deletion rules, time zone helpers (DATA, SEC-S-016) | Settings › Data, account deletion, the daily purge |
| `src/feedback/` | Feedback form schema and stored row, device names, reference, console access per role (FDB, CON-F-003) | The feedback form, its server action, the console Feedback section |

Rules:
- Pass time in as a `Date` (or the Clock from TG6); never read the system clock here.
- Time zones come from the institution row (ACAD-F-001). `DAILY_JOB` is the one exception: the
  daily job runs once for everyone at 03:00 IST (spec 4.3).
- When an RPC repeats a rule from here, its pgTAP test reuses the same vectors.
