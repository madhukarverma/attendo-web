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
| `src/onboarding/institutions.ts` | Active institutions, preselection (ONB-F-001, ONB-F-002) | Step 1, preselecting a sole option |
| `src/onboarding/terms.ts` | Semesters with a published term, the term for a semester (ONB-F-002) | Step 2, which term a student joins |
| `src/onboarding/subjects.ts` | Subject checklist, elective pickers, drafts and their checks (ONB-F-003); one subject's checks and the next colour for Settings › Academics (ONB-F-006) | Step 3, "Add another subject", adding or editing a subject later |
| `src/onboarding/steps.ts` | The step to resume at (ONB-F-005) | Reloading onboarding |
| `src/onboarding/dates.ts` | ISO date check | A rule takes a date |
| `src/auth/password.ts` | Password rules and the strength meter (AUTH-F-001) | Sign-up, reset, AUTH-104 |
| `src/auth/display-name.ts` | Display name rules (AUTH-F-002) | Sign-up, the welcome page |
| `src/text.ts`, `src/text/graphemes.ts` | Code-point length (Postgres `char_length`); grapheme clusters and the letter-or-digit test | Any length limit, cutting names as a reader sees them |
| `src/test-fixtures/nitt.ts` | NIT Trichy MCA rows for tests only (not exported, not in coverage) | Writing a test |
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
