# packages/core

Pure TypeScript domain logic from spec section 5. No React, no I/O, no Node built-ins: spec 4.5
lets this package import only `zod`, `date-fns` and `uuid`, and the boundaries lint rule enforces
it. Tests use Vitest's globals (no `import ... from 'vitest'`) and `vitest.config.js` is plain JS
for the same reason.

| Folder or file | What's inside | Open it when |
|---|---|---|
| `src/index.ts` | The package's only public entry | Exporting something new |
| `src/grades/` | Spec 5.6: assessments, subject marks, grading schemes, SGPA, CGPA, what-if, past terms | Grades, results, GPA |
| `src/insights/` | Spec 5.10 and STAT-F-001: weekly trend, projection, risk list, sort, overall card, the report model. Reads 5.1 numbers through `snapshot.ts`, never recomputes them | Statistics, insights, the PDF report |
| `vitest.config.js` | Test setup and the 95% coverage gate (spec 14.1) | Coverage fails |

Rules:
- Every section 5 test vector appears verbatim as a test, named with its requirement ID or section.
- Compare floats with `EPSILON = 1e-9`. GPA sums are exact in tenths (Stage 7 plan D3).
- Inputs are plain data; callers filter out soft-deleted rows.
