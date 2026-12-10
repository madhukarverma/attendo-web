# packages/core

Pure TypeScript domain rules (spec section 5 and the rules behind Stage 1 screens). No React, no
I/O, no `Date.now()`: callers pass data in, including today's date as `YYYY-MM-DD` in the
institution's time zone. Only `zod`, `date-fns` and `uuid` may be imported (spec 4.5). Nothing
names NIT Trichy (ACAD-F-001). Coverage gate: 95% (spec 14.1).

| File | What it holds | Open it when |
|---|---|---|
| `src/index.ts` | The public API; apps import `@attendo/core` only | Adding or renaming an export |
| `src/academics/types.ts` | Pack row shapes (6.2) in camelCase | A rule needs a course, slot, term or institution |
| `src/academics/short-name.ts` | `shortName`, `isLab` (5.2) | Subject short names, the lab test |
| `src/onboarding/institutions.ts` | Active institutions, preselection (ONB-F-001, ONB-F-002) | Step 1, preselecting a sole option |
| `src/onboarding/terms.ts` | Semesters with a published term, the term for a semester (ONB-F-002) | Step 2, which term a student joins |
| `src/onboarding/subjects.ts` | Subject checklist, elective pickers, drafts and their checks (ONB-F-003) | Step 3, "Add another subject" |
| `src/onboarding/steps.ts` | The step to resume at (ONB-F-005) | Reloading onboarding |
| `src/onboarding/dates.ts` | ISO date check | A rule takes a date |
| `src/auth/password.ts` | Password rules and the strength meter (AUTH-F-001) | Sign-up, reset, AUTH-104 |
| `src/auth/display-name.ts` | Display name rules (AUTH-F-002) | Sign-up, `/welcome` |
| `src/text.ts` | Code-point length (matches Postgres `char_length`) | Any length limit |
| `src/text/graphemes.ts` | Grapheme clusters, the letter-or-digit test (shared with Stage 2's copy) | Cutting or counting names as a reader sees them |
| `src/test-fixtures/nitt.ts` | NIT Trichy MCA rows for tests only | Writing a test |

Tests sit next to each module (`*.test.ts`); each name starts with the requirement ID or spec
section it proves. Stage 0 TG6 adds `src/clock.ts` (Clock, `TEST_NOW`) and `src/ids.ts` (UUID v7
and v5 helpers).
