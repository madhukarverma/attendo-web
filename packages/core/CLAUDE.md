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
| `src/*.test.ts` | Vitest tests next to the code they prove; names carry the spec ID or section | Changing any rule |
| `vitest.config.js` | Reporters and the 95% coverage gate (spec 14.1) | Coverage or test output |

## Rules

- Imports: only `zod`, `date-fns` and `uuid` (spec 4.5, clarification a); tests may also import
  `vitest`. The shared ESLint preset enforces this, including imports by package name.
- Never read the time with `Date.now()` or `new Date()` outside `systemClock`: take a `Clock`.
  Tests use `fixedClock()`, which defaults to `TEST_NOW` (2026-09-15T09:00:00+05:30).
- `tsconfig.json` has no Node types, so `process`, `setTimeout` and the like don't type-check here.
  That's why the Vitest config is plain JavaScript: importing `vitest/config` into the TypeScript
  program would pull Node's types in.
- Coverage stays at 95% or more for lines, branches, functions and statements (`pnpm test` fails
  below it).
- Natural-key ID vectors come from Python's `uuid.uuid5`, never from the code under test. Never
  change `ID_NAMESPACE` or a key format: every existing ID would change.
