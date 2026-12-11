# ADR-0026: Public pages may load 150 KB of JavaScript

- Status: Accepted
- Date: 2026-12-11

## Context

PERF-N-003 sets gzipped first-load JavaScript budgets: public pages 120 KB, the app shell 220 KB,
each extra route chunk 60 KB. It says: "If a budget can't be met, stop and ask the Owner with the
analyzer report (0.5). Never raise a budget silently." Stage 0 TG13 adds the CI script that
enforces the budgets (`scripts/check-bundle-budgets.mjs`, 15.5 item 6).

The first measurement, on the placeholder app of TG10 to TG12, found every page at 137.3 KB
gzipped (116.9 KB with Brotli) before any Attendo code ships to the browser: the app has no client
components yet. The shared chunks are React DOM (70.3 KB), the Next.js 16 runtime and router
(46.1 KB) and smaller framework chunks. So the 120 KB public budget fails on an empty page, and
no change inside Attendo can bring it under. Next.js and React are locked by spec 2 and 3.3.

On 11 Dec 2026 the Agent asked the Owner, with these numbers, to pick a budget. The Owner chose to
raise the public budget to 150 KB.

## Decision

- Public pages: 150 KB gzipped first-load JavaScript (was 120 KB).
- App shell (`/app`, `/console` and their pages): 220 KB, unchanged.
- Each app page's own JavaScript beyond the shell: 60 KB, unchanged.
- `scripts/check-bundle-budgets.mjs` reads `.next/diagnostics/route-bundle-stats.json` after
  `next build`, gzips each first-load chunk at the default level and fails CI above a budget.
  PERF-N-003 in the spec notes the change and points here.
- How the script reads the budgets: a public page's whole first load counts. The app shell is
  `/app`'s first load. Every other `/app` and `/console` page counts only the chunks `/app` doesn't
  load; `/console` has no shell of its own, so its layout counts as its extra.

## Consequences

- Public pages keep about 12 KB of headroom for Attendo's own code, such as the landing page's
  motion. Anything bigger needs code splitting or another decision from the Owner.
- The budgets stay in one place, the script, with a test (`scripts/test/`) that fails if they
  change, so a future raise shows up in review.
- No cost and no new service. Vercel serves Brotli, so real transfers are smaller than the gzip
  numbers the budget counts.

## Alternatives considered

- Keep 120 KB and fail CI until it can be met: blocks every pull request, with no fix available.
- Measure with Brotli: 116.9 KB fits under 120 KB, but PERF-N-003 says gzipped, and changing the
  measure is the same kind of silent raise the spec forbids.
- Replace React DOM with a lighter renderer (Preact compatibility): not supported by Next.js 16 and
  outside the locked stack.
