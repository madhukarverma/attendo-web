# scripts/

CI checks, the keep-alive and generator scripts (spec 4.2), as the `@attendo/scripts` workspace
package so `pnpm lint` covers them all. The `check-*.mjs` files, `keep-alive.mjs`, the two
`lighthouse-*.mjs` and `release.mjs` are plain JavaScript proved by `test/*.test.mjs`
(root `pnpm test:tooling`). TypeScript files run directly on Node 26 (type stripping), and
`pnpm typecheck` and `pnpm test` cover them: imports end in `.ts`, and only erasable syntax is
allowed (no enums, no parameter properties). Print with `process.stdout.write`, never `console`.

| File | What it is | Open it when |
|---|---|---|
| `check-*.mjs`, `keep-alive.mjs`, `test/` | The CI gates and the Supabase keep-alive; the root `CLAUDE.md` map lists each one | A CI gate fails, adding a check |
| `lighthouse-failures.mjs` | Prints what each Lighthouse run measured (with the machine's speed) and the audits behind a failure, on a failed preview and in every nightly job, from the LHCI reports, never their headers | The preview check or the nightly Lighthouse job fails |
| `lighthouse-signed-in.mjs` | Lighthouse on Home and Classes as a seeded student with a week of marks (PERF-N-002, nightly), each run in a new Chrome from Lighthouse's own launcher with the session `../apps/web/e2e/speed.spec.ts` saved: its cookies added by Playwright, then `lhci collect` there through `LHCI_SIGNED_IN_PORT` (`../lighthouserc.cjs`), on a phone slowed less where the machine is slower (`LHCI_CPU_SLOWDOWN`, from the public pages' runs); fails when a run ends on another page or has no score, or when the machine was busy only while its speed was taken | The nightly Lighthouse job fails on /app or /app/classes |
| `release.mjs`, `test/release.test.mjs` | The Release workflow's steps (spec 15.7): main is green, the version, the 16.4 backup through attendo-backups, the wait for production's /api/health, the notes from apps/web's changelog | A release fails, changing the Release workflow |
| `brand-images.mjs`, `test/brand-images.test.mjs` | Draws the icon set and one 1200 by 630 share image per public page with Playwright's Chromium (`node scripts/brand-images.mjs --font <Bricolage Grotesque 800 .woff2>`); rerun after a public page's title or description changes | Icons, favicon, share images |
| `seed-from-csv.ts` | CLI: writes `supabase/seed/*.sql` from `seed/*.csv`; `--check` fails on drift | Running or changing the seed generator |
| `seed-test-users.ts`, `seed/test-users.ts` | CLI (`pnpm seed:test-users`): the 14.3 users, and 29 more students for the journeys and the speed checks (Stage 2 clarification r, Stage 3 clarification t), with confirmed emails through the admin API, on the local stack or staging only (SEC-S-020); reads `SUPABASE_URL` (default: the local stack), `SUPABASE_SERVICE_ROLE_KEY` (the admin API needs it; Semgrep's SEC-S-011 rule allows it in this one script), `TEST_USER_PASSWORD`, and the repository variables `SUPABASE_STAGING_URL` and `SUPABASE_PRODUCTION_URL` to tell the two apart | Test users, the journeys' sign-in |
| `seed/pack.ts` | Reads and validates one college pack; the list of pack files | A seed CSV changes shape, or a validation rule |
| `seed/render.ts` | Pack to SQL text, one file per CSV in foreign-key order | The generated SQL or a table's columns change |
| `seed/sql.ts` | Literals, UUID v5 seed IDs from the table and natural key, idempotent upserts | Quoting, IDs |
| `seed/curriculum.ts` | Spec 20.3 topic and outcome splitting | Syllabus chips look wrong |
| `seed/csv.ts` | RFC 4180 parser and the `seed/<file>:<line>` problem format | A CSV won't parse |
| `seed/files.ts` | Reads the root seed folder, compares with and writes `../supabase/seed/` | Paths, drift |
| `seed/*.test.ts` | `node --test` suites; `seed/render.test.ts` holds the drift check | Any change here |

Regenerate after editing a CSV: `pnpm seed:generate`, then commit the CSV and the SQL together.
The test "6.9 committed seed SQL matches the CSVs" fails in CI when they disagree.
