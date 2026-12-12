---
paths:
  - 'packages/core/**'
---

# packages/core

- Pure TypeScript domain logic (section 5, 4.2): no React, no I/O, no network, no Dexie, no
  Supabase, no environment variables.
- Imports only `zod`, `date-fns` and `uuid` (4.5, clarification a). The boundaries lint rule
  enforces it; never silence it.
- Time comes from a `Clock` argument (14.3), or from a `today` ISO date (`YYYY-MM-DD`) the caller
  reads from the Clock in the institution's zone. Never call `Date.now()` or `new Date()` without
  an argument here. Tests use the fixed clock at `2026-09-15T09:00:00+05:30` (`TEST_NOW`).
- Dates are the institution's (Asia/Kolkata for NIT Trichy, 0.6), never the machine's zone.
- IDs (4.4.3): `newId()` makes UUID v7 from the Clock. Natural-key rows use the v5 helpers with
  the fixed namespace. Never change the namespace or a key format: the same mark must get the
  same ID on every device.
- Every rule in section 5 has tests with its vectors, and each test names its ID, for example
  `"ATT-F-001 ..."`, or the section when there is none (clarification m).
- Coverage gate: 95% lines and branches (14.1). Don't lower it; add the missing case.
- Public API through `src/index.ts` only. knip fails on unused exports, so export what's used.
