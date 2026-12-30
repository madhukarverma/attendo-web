# Stage 2 evidence

Proof for each task group and exit gate (spec 0.2 step 6). Collected on 30 Dec 2026 (IST) in a Linux
cloud session, with `main` at e8abaa7. Every task group merged through a pull request once its checks
were green (the Owner's approval of 11 Dec 2026), after a `reviewer` pass in a fresh context whose
blocking findings were fixed first. "Broken on purpose" below: each new rule was changed once, one
by one, to see a test fail; where none did, the test was made stronger. The "as built" notes in
[stage-02-plan.md](stage-02-plan.md) record what changed on the way.

## Task groups

| Task group | Pull requests | Proof |
|---|---|---|
| TG1 plan | [#85](https://github.com/madhukarverma/attendo-web/pull/85) | You approved it on 24 Dec 2026 at 06:19 IST ("Approve and build"), with the recommended option of each decision |
| TG2 core rules | [#86](https://github.com/madhukarverma/attendo-web/pull/86) | Every 5.1 vector and display example word for word; "Can miss" and "Attend the next" compared with counting one class at a time, for every target from 1 to 100 and up to 40 classes held; percentages compared with whole-number arithmetic up to 200 classes; the minutes around midnight in the college's time zone |
| TG3 marks table | [#87](https://github.com/madhukarverma/attendo-web/pull/87) | `090_attendance_marks.test.sql`: core's ID vectors, a push applied twice, the later of two edits wins, clearing and marking again on the same row, each refusal with its code, paging over the three tables, no direct writes, an account deleted with its marks; `050_role_matrix.test.sql`: each of the six roles against a student's mark |
| TG4 marks in the offline engine | [#88](https://github.com/madhukarverma/attendo-web/pull/88), [#89](https://github.com/madhukarverma/attendo-web/pull/89) | `packages/sync` with `fake-indexeddb`: the upgrade with changes waiting, two devices that end up equal, dropped changes, the first pull. The real 0.1.1 ran beside this version in one browser, and after a rollback to it, in Chromium and WebKit. That trial found a bug of 0.1.1's: with three tabs open they synced without end (602 requests in 5 seconds, 1 since #89) |
| TG5 device data | [#90](https://github.com/madhukarverma/attendo-web/pull/90), [#91](https://github.com/madhukarverma/attendo-web/pull/91) | Ten quick changes make one push; shared data from a week ago comes back without a connection and is gone after signing out; two students on one browser never see each other's rows, and the first one's waiting change is sent when they sign in again; `sync-banner.spec.ts`: SYNC-202 and SYNC-204 with their buttons, from the real database's refusals |
| TG6 UI kit | [#92](https://github.com/madhukarverma/attendo-web/pull/92), [#93](https://github.com/madhukarverma/attendo-web/pull/93) | Story checks in Playwright's image, each story in both themes with axe and its picture: the mascots' loops, their pause off screen and in None mode, the mark buttons, the progress bar, the sheet and the menu with real touches, keys and focus |
| TG7 Classes | [#94](https://github.com/madhukarverma/attendo-web/pull/94), [#95](https://github.com/madhukarverma/attendo-web/pull/95), [#96](https://github.com/madhukarverma/attendo-web/pull/96), [#97](https://github.com/madhukarverma/attendo-web/pull/97) | Journey 2 (`journey-attendance.spec.ts`): marks, percentages and lines, undo, another day from the strip, its keys and the date field, a reload, and the same marks in a new browser that got them from the server. #97: a screen that fails says so inside the shell, and the other tabs still open |
| TG8 Swipe | [#98](https://github.com/madhukarverma/attendo-web/pull/98), [#99](https://github.com/madhukarverma/attendo-web/pull/99) | Core's rules at exactly 28% and 20%, with flicks and flicks back; `swipe.spec.ts` with real touches: the card under the finger, its flight frame by frame, caught in the middle of it; journey 3: 8.4's first acceptance test, one undo across both views, drags to all four sides, keys, and the buttons above the navigation on three small phones |
| TG9 subject page, adding subjects | [#100](https://github.com/madhukarverma/attendo-web/pull/100), [#101](https://github.com/madhukarverma/attendo-web/pull/101), [#102](https://github.com/madhukarverma/attendo-web/pull/102), [#103](https://github.com/madhukarverma/attendo-web/pull/103), [#104](https://github.com/madhukarverma/attendo-web/pull/104) | Against the local Supabase: a past day corrected and the numbers follow, the target raised, a subject archived (ATT-302) and restored, an elective added from the list and a subject by hand; the name that grows into the page, and nothing that does in None mode; on small phones the keyboard goes through all of Classes with nothing covered by the bar |
| Sign-up says when an email has an account | [#105](https://github.com/madhukarverma/attendo-web/pull/105) | You asked for it on 26 Dec 2026 (AUTH-110, ADR-0037). `journey-sign-up.spec.ts`: an address that has an account, typed with capitals and spaces; one that signs up twice with two passwords; pgTAP: Auth's own table refuses a second account for an email |
| TG10 Home and the avatar menu | [#106](https://github.com/madhukarverma/attendo-web/pull/106), [#107](https://github.com/madhukarverma/attendo-web/pull/107), [#108](https://github.com/madhukarverma/attendo-web/pull/108) | The 5.3 vectors and the greeting at each boundary; `overview-card.test.tsx`: every state and sentence of the card; a new device shows all of a student's marks at once or none; journey 2 goes on to Home and signs out from the menu, with a mark undone and then the connection gone in the middle of it |
| TG11 offline and install | [#110](https://github.com/madhukarverma/attendo-web/pull/110), [#111](https://github.com/madhukarverma/attendo-web/pull/111) | `offline.spec.ts`: pages never opened open without a connection, a mark made there is kept, a second student sees nothing of the first, what each kept page holds, signing out deletes them, a new release waits, says so and takes over. Tried on Vercel: the worker with every file on its list, and the emergency worker, which left neither a worker nor a copy ([run](https://github.com/madhukarverma/attendo-web/actions/runs/52304028991)) |
| TG12 journey 4 and the speed checks | [#112](https://github.com/madhukarverma/attendo-web/pull/112), [#113](https://github.com/madhukarverma/attendo-web/pull/113) | `journey-offline.spec.ts`: three subjects marked without a connection, a reload, and a second device has them within 60 seconds of the first being back; it fails in a build that syncs every 10 minutes. `speed.spec.ts` (PERF-N-005) and Lighthouse on Home and Classes, every night. #113: on a connection that is up but dead a kept page opens after 3 seconds |
| TG13 landing page | [#115](https://github.com/madhukarverma/attendo-web/pull/115) | `public.spec.ts`: five real screenshots in the device's theme, each with a description, its true size and a blurred copy until it loads; Lighthouse on `/`: 100 in all four categories |
| TG14 close | [#116](https://github.com/madhukarverma/attendo-web/pull/116), this file's PR, the 0.2.0 version PR | #116: what the night run of 30 Dec found, put right (a build tool with a new security notice, a slip in a test, and a speed check that depended on which machine GitHub gave it). Then the threat model's v3, the help and the front page read against what is live, `docs/architecture.md`, this file and STATUS.md |

## Exit gates

| Gate (spec 18, Stage 2) | Result | Proof |
|---|---|---|
| E2E journeys 2, 3 and 4 pass | Pass | [Nightly](https://github.com/madhukarverma/attendo-web/actions/runs/52741847342) at 1e241d7, the same files as `main` at e8abaa7: 766 tests on Chromium, WebKit, Pixel 7 and iPhone 14, all passed, among them journeys 2 and 3 (`journey-attendance.spec.ts`) and 4 (`journey-offline.spec.ts`). [CI on `main`](https://github.com/madhukarverma/attendo-web/actions/runs/52745190935) runs the same journeys in Chromium: `web (build and smoke)` passed 192 tests against the local Supabase with the test users |
| The offline test passes on Chromium and WebKit | Pass | The same nightly run: `journey-offline.spec.ts` (mark three subjects without a connection, reload, reconnect, and a second device has them within 60 seconds) and `offline.spec.ts`, each in both engines, as a desktop and as a phone |
| The core coverage gate passes | Pass | `packages/core`: 247 tests cover all of its statements, functions and lines, and 98% of its branches; the gate is 95% (`vitest.config.js`), and CI fails below it |
| UAT: a week marked on a phone and a laptop, offline and online, and both agree | Waiting for you | The steps are below, under "UAT and release" |

The end-of-stage run (plan, Verification) is CI on `main` at e8abaa7, each job on a fresh checkout
with `pnpm install --frozen-lockfile`: format, lint, typecheck, every package's tests, the seed
check, `check:map` (7 maps), `check:traceability` (110 IDs), the Storybook build and `test:visual`
(292 story checks), knip and `pnpm audit` (`ci`); Semgrep, OSV-Scanner and gitleaks (`security`);
`supabase start`, the migrations, the seed and `supabase test db`: 10 files, 360 tests (`db`); the
build, the page budgets, the public-env leak check and the smoke set (`web`). Run again locally on
30 Dec 2026: 1,925 unit and tooling tests pass (core 247, ui 232, db 38, sync 133, web 1,015, config
33, scripts 49, tooling 178). The Release workflow's dry run comes with the backups: production has
students, so it stops, dry or not, until it can back them up.

Traceability: every Stage 2 ID has a row, 42 of the table's 110, each with its tests. The one ID the
plan only mentions, ACAD-F-002 (moving to the next semester), is Stage 3's and has no row yet.

## What the trials found

- **The speed of later visits (PERF-N-005).** On GitHub's machines, slowed four times as a phone:
  Home shows its numbers 575 ms after it is opened and Classes 736 ms (medians of five visits), of
  the 1,000 allowed.
- **Lighthouse every night (PERF-N-002)**, medians in the same run: `/`, `/sign-in` and Home as a
  student with a week of marks score 100. On Classes nothing moves, and its scripts hold the page up
  for 77 ms of the 200 allowed. Its score as a whole, 80, isn't judged, for the next point's reason.
- **Classes on a device that is new** shows its largest text, a subject's name, only once the server
  has sent the student's data: after about 5 seconds on Lighthouse's slow phone, where PERF-N-001
  asks for 2.5 at the 75th percentile of real visits. Every later visit has it from the device.
  STATUS.md keeps it as an open issue.
- **Two bugs of 0.1.1's, fixed here and live with 0.2.0:** three open tabs synced without end (#89),
  and signing up with an email that has an account said "Check your email" and sent nothing (#105,
  found by you).
- **A sign-out that could lose the session's end (#113):** on a connection that is up but dead it
  deleted the device's data and then could not reach the server. It now asks first whether Attendo
  answers.
- **Still to be seen on a real iPhone:** the calendar button of Classes (`showPicker()` isn't in
  Safari there), Attendo on the Home Screen, without a connection too, and a tab that slept while a
  new version came.

## Threat model

`docs/security/threat-model.md` is at v3: STRIDE tables for attendance and for what a device keeps
(marks, shared data, the kept pages and the service worker), Stage 2's accepted risks, and
review-log lines for TG5, the sign-up change, TG11 and this close (SEC-S-030). No new secret, host
or table came with the stage but `attendance_marks`.

## UAT and release

The test on staging, https://attendo-staging.vercel.app (`main`'s newest build on the staging
database), takes about 20 minutes with an Android phone and a laptop. Semester II starts on 4 Jan
2027, so until then it uses a week of Semester I.

1. **Phone:** open the address in Chrome, sign in to Vercel when it asks, then to Attendo. Tap the
   round button with your initial, then "Install app", and open Attendo from its new icon. Look at
   Settings › Academics: if the semester there isn't Semester I, choose it with "Change programme or
   semester".
2. **Laptop:** open the same address and sign in with the same account.
3. **Phone, online:** in Classes go to Monday, 26 Oct with the calendar button (an ordinary teaching
   week), and mark that day and Tuesday in the list. Press "Undo" once and mark again.
4. **Phone, in flight mode:** mark Wednesday, 28 Oct by swiping, with one undo. Close Attendo and
   open it again. It starts at Home, and Classes at today: go back to 28 Oct, where the marks are
   still there.
5. **Laptop, with its Wi-Fi off:** mark Thursday in the list and Friday by swiping, with one undo.
   Reload the page: the marks are still there.
6. **Both online again:** within a minute both show the same marks, and the same percentages on Home
   and on a subject's page.
7. In Settings › Appearance set the motion to None and open Classes: its mascot stands still. Then
   sign out from the round button on both: nothing of your data is left on the page or behind the
   Back button.

If someone near you has an iPhone: try the calendar button in Classes. Then add Attendo with
Safari's Share, "Add to Home Screen", and open it from there, once with internet and once in flight
mode. Vercel's sign-in may stand in the way of that, which the real site doesn't have.

Release 0.2.0 waits for your "accepted", and for the backups: production has had students' data
since 26 Dec 2026, and the Release workflow stops until it can back that up
([restore.md](../runbooks/restore.md), One-time setup). Its record will say what a rollback to 0.1.1
means: that version has no marks, a phone can stop syncing there until the next release, and a
browser that has opened 0.2.0 keeps its service worker ([incident.md](../runbooks/incident.md), step
3). Nothing a student marked is lost either way.
