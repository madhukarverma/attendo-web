# packages/core

Pure TypeScript domain logic from spec section 5. No React, no I/O, no Node built-ins: spec 4.5
lets this package import only `zod`, `date-fns` and `uuid`, and the boundaries lint rule enforces
it. Tests use Vitest's globals (no `import ... from 'vitest'`) and `vitest.config.js` is plain JS
for the same reason.

| Folder or file | What's inside | Open it when |
|---|---|---|
| `src/index.ts` | The package's only public entry | Exporting something new |
| `src/grades/` | Spec 5.6: assessments, subject marks, grading schemes, SGPA, CGPA, what-if, past terms | Grades, results, GPA |
| `vitest.config.js` | Test setup and the 95% coverage gate (spec 14.1) | Coverage fails |

Rules:
- Every section 5 test vector appears verbatim as a test, named with its requirement ID or section.
- Compare floats with `EPSILON = 1e-9`. GPA sums are exact in tenths (Stage 7 plan D3).
- Inputs are plain data; callers filter out soft-deleted rows.
