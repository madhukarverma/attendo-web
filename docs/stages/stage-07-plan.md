# Stage 7 plan: Statistics, grades, insights, reports (release 0.7.0)

- Status: Drafted on 10 Dec 2026. On 10 Dec the Owner asked the Agent to take every decision
  itself without asking ("make the best possible decision ... do not ask for any approval"), so
  each decision below is taken as recommended. The Owner can change any of them on return; each one
  names what would change.
- Stage 7 is being prepared in parallel with Stages 0 to 6, at the Owner's request, instead of
  after Stage 6 is accepted (spec 0.2 step 8). So only the work that needs no unmerged code is
  built now: the pure domain logic in `packages/core` (TG2, TG3). Everything else waits for the
  entry conditions below.
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 7 turns the marks students already record into numbers they can act on: statistics per
subject, a weekly trend, projections and a risk list, their assessment marks and final results with
SGPA and CGPA, and a PDF report. It adds no new data source except the student's own assessments
and results.

Sources read: spec 0, 4.2, 4.4.1 to 4.4.4, 4.5, 4.6, 5 (intro), 5.1, 5.4, 5.5, 5.6, 5.10, 6.2, 6.4,
6.6, 6.7, 6.9, 8.10, 8.11, 9.6, 9.11, 9.12, 13.1, 13.2, 14.1 to 14.3, 15.3, 17, 18 (Stage 7);
`seed/nitt_grading_scheme.csv`, `seed/nitt_mca_courses.csv`, `seed/nitt_mca_terms.csv`,
`seed/institution_nitt.csv`; [stage-00-plan.md](stage-00-plan.md) for the planned interfaces.

**Entry conditions (spec 18):** Stage 6 accepted. For the parts built now, the only real
dependencies are the `packages/core` workspace (Stage 0 TG6) and the 5.1 attendance functions
(Stage 2). TG2 and TG3 carry a minimal copy of the TG6 workspace files so their tests run on
`main` today; see "Integration" below.

**Scope (spec 18, Stage 7):** 5.6 and 5.10; 8.10 (STAT-F-001, INS-F-001, GRD-F-001, GRD-F-002,
GRD-F-003); course results; the PDF report.

---

## Decisions (taken as recommended, 10 Dec 2026)

**D1. Where the PDF is made**
1. **In the browser, with `@react-pdf/renderer` loaded only when the student taps "Download report
   (PDF)". Recommended, taken.** The data is already on the device (offline-first, 4.4), so the
   report works offline, nothing personal passes through a server or its logs (rule 0.4.10), and
   the library stays out of the first-load JavaScript (PERF-N-003, PERF-N-007).
2. A server route that renders the PDF. Needs the user's data on the server and adds a function
   invocation per download.

**D2. How the exit gate "the PDF matches the on-screen numbers" is tested**
1. **Add `pdfjs-dist` as a dev-only dependency to extract the PDF's text in a Vitest test.
   Recommended, taken.** It's Mozilla's PDF reader, needs no native build and never ships to
   users. Rule 0.4.5 asks for an ADR approved by the Owner: ADR-0025 records it in TG8, marked
   "taken under the Owner's 10 Dec instruction, open to review".
2. Turn off PDF compression and read the text operators by hand. Fragile: `@react-pdf/renderer`
   subsets fonts, so glyph codes don't map back to text without the font's CMap.

**D3. Exact SGPA and CGPA rounding**
1. **Compute in integers. Recommended, taken.** Credits and grade points are `numeric(3,1)`, so
   ×10 makes them whole numbers; the sums stay exact and half-up rounding to 2 decimals is done on
   the exact fraction. 7.125 shows as 7.13, which `Math.round(7.125 * 100) / 100` gets right only
   by luck of binary representation, and similar values get wrong.
2. Floating point with an epsilon nudge.

**D4. Weeks with no held class in the weekly trend (5.10)**
1. **The point is empty (a gap in the line, "No classes yet" in the table view). Recommended,
   taken.** 5.1 defines percent as 0 when held is 0; drawing that as 0% would show a fall that
   never happened.
2. Plot 0, following the formula literally.

**D5. The last point of the weekly trend**
The current ISO week's point includes marks up to today, not to the week's Sunday. Taken; the
table view labels it "This week".

**D6. Projection text and rounding (5.10)**
"At your current rate you'll finish at Y%" shows Y with the 5.1 list rule (whole number, half-up
on track, rounded down below target), so a projection under the target never reads as the target.
The note is "(below {target}%)" with the subject's own target, not a fixed 75. Taken.

**D7. Risk list order (5.10)**
Sorted by classesNeeded, descending; "unreachable" sorts first; ties by subject name (A to Z) so
the order is stable. A subject is at risk when it's below target now (5.1 isOnTrack is false) or
its projection is below target. Taken.

**D8. What-if SGPA with some letters not picked (GRD-F-002)**
1. **Count only the courses with a pick, and say "Based on N of M courses" until every course has
   one. Recommended, taken.** The panel updates as the student picks, which is what makes it
   useful.
2. Show nothing until every course has a pick.

**D9. Results for past terms (GRD-F-003) and the `course_results` row**
Spec 6.4 gives `course_results` a `subject_id`, but 5.6 says "subjectId or courseId", and a
Semester II student adding Semester I results may have no Semester I subjects. Taken:
- `subject_id` and a new `course_id` are both nullable, with a check that at least one is set;
- the row ID is UUID v5 of `user_id | term_id | course_id or subject_id`, like the natural-key
  rows in 4.4.3, so two offline devices entering the same result make one row, not two;
- 4.4.3 and 6.4 get this as a spec clarification in TG4's PR.

**D10. Precision of an assessment or subject percent (5.6 is silent)**
One decimal, rounded half-up, like the subject page in 5.1. Taken (0.6: nearest existing rule).

**D11. Grades sharing (8.11)**
Stage 7 adds no sharing. `profiles.share_grades_with_friends` (default false) already exists from
Stage 0; the friend's grade view is Stage 8 (FRN-F-003).

**D12. The 5.10 projection always equals the current percent**
With r = present / held, (present + r × remaining) / (held + remaining) simplifies to r, so the
projection, as first written, could never differ from today's percent, and "projection below
target" added nothing to the risk list.
1. Build 5.10 exactly as written. The projection then never warns anyone.
2. **A recent-rate projection. Taken on 10 Dec, under the Owner's instruction to decide without
   asking.** r is present / held over the last 4 ISO weeks (the current week and the 3 before it,
   up to today) when they hold at least 5 sessions, and over the whole term otherwise. A student
   who has started skipping sees the warning before their percent drops, and one who has started
   attending again sees the recovery. Spec 5.10 records the change (TG3's PR).

### Spec clarifications (taken along with the plan)

- a. `packages/core` exposes Stage 7 logic under `grades/` and `insights/`. Insights takes the 5.1
  attendance numbers it needs as input (an `AttendanceSnapshot`), instead of recomputing them, so
  Stage 2's `attendance` module stays the single source of 5.1.
- b. Timetable slots and the class-day test (5.4, 5.5) reach insights as plain data and a
  predicate, so insights doesn't depend on how Stage 3 stores them.
- c. A subject percent with no assessments is "No marks yet" (null), and a weighted subject whose
  weights add up to 0 is also null, rather than dividing by zero.
- d. `credits` of 0 count in neither sum (they add nothing); `credits` missing (null) puts the
  course code in "Credits missing for: ...". A term whose results have no credits at all shows
  "No results yet".
- e. CGPA counts every saved result once. The results form allows one result per course per term
  (D9 makes that the row's identity). Re-attempts after an F are out of scope until the Owner says
  how NIT Trichy records them.
- f. The overall card's "No class" is the number of cancelled marks (5.1: cancelled marks store 1
  session and aren't held).
- g. STAT-F-001's "by risk" sort uses the same order as the risk list (D7), with on-track subjects
  after it, by name.

---

## Versions

Checked on npm on 10 Dec 2026; each is checked again with `pnpm view` when it's installed, and
ADR-0021 is updated in that PR (3.1).

| Package | 3.3 major | Pin | Where |
|---|---|---|---|
| `vitest`, `@vitest/coverage-v8` | none | 5.1.2 | `packages/core` (TG2) |
| `recharts` | 3 | 3.11.3 | `packages/ui` charts (TG6) |
| `@react-pdf/renderer` | 4 | 4.9.2 | `apps/web` report (TG8) |
| `pdfjs-dist` | not in 3.3 | 6.5.438 (dev only) | report test (TG8, D2, ADR-0025) |

---

## Task groups (one PR each, about 400 changed lines excluding tests)

Every PR follows the Stage 0 steps: the 15.5 gates locally, the PR template, a reviewer pass in a
fresh context, the CLAUDE.md map in the same PR, and STATUS.md ticked. Test names carry the IDs
(0.3); items without an ID name the section (clarification m of Stage 0).

**TG1 `docs/stage7-plan`: save the plan**
- Files: `docs/stages/stage-07-plan.md`; CLAUDE.md map row.
- Proof: docs only, reviewed in the PR.

**TG2 `feat/stage7-core-grades`: grades domain (5.6). Built now.**
- IDs: GRD-F-001 (logic), GRD-F-002, GRD-F-003 (term list), 5.6 vectors; D3, D8, D10;
  clarifications c, d, e.
- Files, under `packages/core/src/grades/`:
  - `assessment.ts`: `assessmentPercent`, `assessmentIssues` (`GRD-702` when scored is over the
    maximum; field limits from 5.6), `subjectMarks` (unweighted and weighted, `GRD-701` for mixed
    weights), `SUGGESTED_ASSESSMENT_TITLES`;
  - `scheme.ts`: `GradingScheme`, `gradePointsFor`, `expectedLetter` (null in relative mode,
    "Expected (guide)" letter in absolute mode);
  - `gpa.ts`: `sgpa`, `cgpa`, `whatIfSgpa`, `formatGpa` (exact half-up, D3), credits-missing list;
  - `terms.ts`: `termsForResults` (GRD-F-003: the programme's terms up to the current one);
  - `decimal.ts`: exact tenths and half-up rounding of a fraction;
  - `index.ts`.
- Workspace files (a minimal copy of Stage 0 TG6's, see Integration): `packages/core/package.json`,
  `tsconfig.json`, `eslint.config.js`, `vitest.config.ts` (95% line and branch coverage, 14.1),
  `src/index.ts`, `CLAUDE.md`; `knip.json` entry.
- Proof: every 5.6 test vector verbatim (9.00; 7.125 shown as 7.13; MCA Semester I = 9.33;
  relative mode gives no letter; no results gives null), plus mixed weights, clamping, credits
  missing, what-if and the past-term list. 95% coverage.

**TG3 `feat/stage7-core-insights`: statistics and insights domain (5.10, STAT-F-001). Built now.**
- IDs: STAT-F-001 (overall card, sort), INS-F-001 (logic), 5.10; D4 to D7, D12;
  clarifications a, b, f, g.
- Files, under `packages/core/src/insights/`:
  - `snapshot.ts`: `AttendanceSnapshot`, the 5.1 numbers insights needs (the port in
    clarification a);
  - `dates.ts`: ISO-date helpers (ISO week start, add days, weekday), pure and time-zone free;
  - `trend.ts`: `weeklyTrend` (cumulative percent at the end of each ISO week, D4, D5);
  - `projection.ts`: `remainingFromTimetable` (slots on class days from tomorrow to
    classes_end), `recentSample` (the last 4 weeks, D12), `projection` (5 held minimum, D6 text
    parts);
  - `risk.ts`: `riskList` (D7), `sortSubjectStats` (name, percent, risk);
  - `overall.ts`: `overallTally` (present, absent, no class, held);
  - `report.ts`: `buildAttendanceReport`, the one model both the screen and the PDF render
    (header, a row per subject, overall percent, the 5.10 footer), so the PDF test compares like
    with like;
  - `index.ts`.
- Proof: unit tests for each rule, using the 5.1 vector numbers and the seed's July 2026 dates
  (term start 13 Aug 2026, test clock 15 Sep 2026). 95% coverage.

**TG4 `feat/stage7-db`: `assessments` and `course_results` tables**
- Needs: Stage 0 TG9 (base schema), the Stage 1 and 2 sync engine (`sync_push`, `packages/sync`).
- IDs: 6.4, 6.7, 4.4.1, SEC-S-003; D9.
- Files:
  - a migration: both tables with the 4.4.2 columns, the 6.4 checks (`title ≤ 60`,
    `scored ≥ 0`, `max_marks > 0 and ≤ 1000`, `scored ≤ max_marks`, weight above 0 and at most
    100), D9's nullable `course_id` and its check, the `(user_id, sync_seq)` indexes, RLS select
    own rows, no write policies (writes go through `sync_push`), and both tables in `sync_push`'s
    allow-list;
  - `packages/db` types and Zod schemas; `packages/sync` Dexie stores;
  - the v5 helper for `course_results` in `packages/core/src/ids.ts`;
  - spec 4.4.3 and 6.4 clarification (D9).
- Proof: pgTAP for each policy (owner, another user, anon) and each check; a sync round-trip test.

**TG5 `feat/stage7-grades-ui`: the Grades tab (GRD-F-001 to 003)**
- Needs: TG2, TG4, Stage 1's app shell and academics module.
- Files: `apps/web/src/features/grades/` (`components/`, `hooks/`, `schemas.ts`, `queries.ts`,
  `index.ts`):
  - per subject: assessments, the add form with the 5.6 title chips, the percent; the relative
    note under NIT Trichy, "Expected (guide)" only under absolute grading;
  - per term: a letter per course, SGPA, "Credits missing for: ...", "No results yet", the
    "What if" panel (picks not saved, D8);
  - CGPA across terms; past terms (GRD-F-003);
  - the 9.12 Grades empty state (Pentose), skeletons, ErrorNote;
  - `messages/en.json` strings, `GRD-701` and `GRD-702` in `docs/error-codes.md` and their help
    pages.
- Proof: Testing Library tests for the form (both error codes, chips), the what-if panel and the
  relative note; 70% feature coverage.

**TG6 `feat/stage7-charts`: chart components (9.11)**
- Needs: Stage 0 TG7 and TG8 (tokens, Storybook).
- Files: `packages/ui/src/charts/` with `BarList` (per-subject bars with the target marker) and
  `TrendChart` (lines), both on `recharts` 3 and loaded with `dynamic()` (PERF-N-007):
  - one axis; 2 px lines; bars at most 24 px with 4 px rounded data ends; 1 px recessive grid;
  - a legend for 2 or more series, direct labels up to 4;
  - colours from the 9.2 subject colours in fixed order, a 9th series folds into "Other";
  - tooltips with exact values, tabular numbers, and a "Show as table" toggle;
  - stories for every state.
- Proof: unit tests for series folding and the table view; Storybook screenshots; the 9.11 review
  checklist in the evidence file.

**TG7 `feat/stage7-stats-ui`: `/app/stats` Attendance and Insights tabs**
- Needs: TG3, TG6, Stages 2 and 3 (marks, timetable, calendar).
- IDs: STAT-F-001, INS-F-001.
- Files: `apps/web/src/features/insights/`; the route `/app/stats?tab=attendance|insights|grades`
  with Radix tabs:
  - Attendance: the overall card (present, absent, no class, held), per-subject bars with the
    target marker, status icon and label, the sort control;
  - Insights: weekly trend (up to 8 colours, more subjects in a selector), projections, the risk
    list, "Download report (PDF)" and "Print" (a print stylesheet of the report view);
  - the 9.12 Stats empty state, skeletons, ErrorNote.
- Proof: hook tests; axe on all three tabs in both themes.

**TG8 `feat/stage7-report-pdf`: the PDF report**
- Needs: TG3, TG7.
- IDs: INS-F-001 (report), 5.10; D1, D2.
- Files: `apps/web/src/features/insights/report/` (the `@react-pdf/renderer` document, lazy
  loaded), `docs/adr/0025-pdf-text-in-tests.md`, ADR-0021 rows.
- Proof (exit gate): a Vitest test renders the PDF from a fixed `buildAttendanceReport` model,
  extracts its text with `pdfjs-dist`, and checks that every number and line of the model appears
  in it, and the footer "Self-recorded with Attendo. Not an official record." A Playwright check
  downloads the PDF and checks its file name and type.

**TG9 `test/stage7-e2e`: journey 10 and accessibility**
- IDs: 14.2 journey 10, A11Y-N-001.
- Files: `apps/web/e2e/grades.spec.ts`: a seeded student enters the MCA Semester I results
  (letters A, S, B, A, S, S, A) and sees SGPA 9.33; adds Semester II results and sees the CGPA
  from the same 5.6 sums; the what-if panel never saves.
- Proof: the journey passes on the CI production build; axe clean on `/app/stats`.

**TG10 `docs/stage7-close`: evidence, traceability, release**
- `docs/stages/stage-07-evidence.md`: test reports, the PDF comparison output, the 9.11 checklist,
  screenshots in both themes.
- `docs/traceability.md` rows; STATUS.md; the changeset for 0.7.0.
- UAT (you): add assessments to two subjects; enter your Semester I letters and check the SGPA;
  try the what-if panel; open Insights and download the PDF; print it.

---

## Integration with the other stages

Stage 7's `packages/core` work is written before Stage 0 TG6 and Stage 2 are merged:
- The workspace files in TG2 match TG6's plan (strict TypeScript, Vitest, 95% coverage). If TG6
  merges first, TG2 is rebased and keeps TG6's versions of those files; only `src/index.ts` needs
  both sets of exports.
- TG3 is stacked on TG2, so it carries no second copy of the workspace files.
- `insights/snapshot.ts` is the only place insights meets 5.1. When Stage 2's attendance module
  lands, the screens build an `AttendanceSnapshot` from its functions; nothing in insights changes.
- Nothing here edits a file another stage owns, apart from `knip.json`, CLAUDE.md's map and
  `src/index.ts`, where both sides' lines are kept.

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journey 10 passes | TG9 |
| The PDF opens and matches the on-screen numbers (extracted text) | TG8 (D2) |
| Charts meet 9.11 (review checklist) | TG6, re-checked on the real screens in TG10 |

## Risks

- **Bundle size:** `recharts` and `@react-pdf/renderer` are large. Both are dynamic imports on the
  tab or click that needs them, and the Stage 0 TG13 budget script checks `/app/stats` stays within its
  60 KB route budget (PERF-N-003). If it can't, I stop and ask with the analyzer report.
- **`@react-pdf/renderer` and React 19 or the React Compiler:** checked at install; the report is
  rendered outside the compiled tree if needed.
- **Fonts in the PDF:** Bricolage Grotesque is embedded from the self-hosted file, so the PDF
  matches the app and needs no network.
- **Re-attempted courses** (clarification e) may need a rule from the Owner later.
- **Projection (D12)** departs from the spec's first wording; the Owner can switch it back by
  passing no recent sample.

## Verification

- Every PR: the 15.5 gates locally, then in CI.
- End of stage: on a fresh clone, the full test suite, `supabase test db`, `pnpm build`, journey 10
  and the PDF test pass; the evidence file is complete; the Owner runs the UAT.
