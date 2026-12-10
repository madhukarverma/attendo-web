# Stage 5 plan: Notifications (release 0.5.0)

- Status: Written by the Agent on 11 Dec 2026 while the Owner is away. The Owner asked, in chat on
  11 Dec 2026 (IST), for every decision to be taken without approval questions. Spec 0.1 puts a
  written instruction from the Owner above the spec, so this plan takes the recommended option for
  every decision and every clarification below. Each one is marked so the Owner can change it before
  the task group it affects merges.
- Built in parallel with Stages 0 to 4, at the Owner's request. Spec 0.2.8 says a stage starts only
  after the previous one is accepted, so only TG2 (pure domain logic in `packages/core`) is built
  now. Every other task group waits for the code it names under "Needs".
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 5 adds notifications: push subscriptions per device, the minute job that computes and sends
notifications, quiet hours, the notification centre, the Settings › Notifications section, and the
"Mark done" action on reminder notifications. Spec 18 also gives this stage the `reminders` table
and a minimal "New reminder" sheet, which Stage 6 extends (agreed with the Stage 6 thread on
11 Dec 2026: Stage 6 doesn't create the table).

Sources read: spec 0, 3.3, 4.1 to 4.8, 5.4, 5.5, 5.8 (reminders), 5.9, 6.4 to 6.8, 8.6 (GRP-F-011,
020, 030, 051), 8.7, 8.12, 9.12 (notification and reminder empty states), 11 (SEC-S-001, 005, 007,
010, 011, 013, 018), 12 (PRV-P-007), 13.1 (PERF-N-012), 14.1 to 14.3, 15, 16.1, 16.2, 17, 18
(Stages 3 to 6 and 10), 20.1; `docs/stages/stage-00-plan.md`; ADR-0021. Versions and limits were
looked up on 11 Dec 2026.

---

## Decisions (taken as recommended; the Owner can change any of them)

**D1. `web-push` version** (spec 3.3 says 3; ADR-0021 left it "decided when first used")
1. **4.0.0, pinned exactly. Recommended, taken.** 3.x has had no release since 3.6.7 in Jan 2024.
   4.0.0 shipped on 6 Nov 2026 with the same `sendNotification`, `setVapidDetails` and
   `generateVAPIDKeys` API, as an ES module, needing Node 16 or later. It ships no type
   declarations, so `apps/web/src/server/internal/push/web-push.d.ts` declares the three functions
   used (no `@types/web-push`, which describes 3.x). Recorded in ADR-0021 in TG4.
2. 3.6.7, following the table. Unpatched for almost three years.

**D2. Which kinds quiet hours hold** (6.6 and NTF-F-005 disagree)
6.6 says quiet hours hold "every notification except reminders the user set themselves". NTF-F-005
lists only class_start, group_change and announcement.
1. **Hold every kind except reminders, as 6.6 says. Recommended, taken.** Friend requests then wait
   until the morning too, which is what a student who sets quiet hours expects. A held friend
   request is delivered only if it's still pending.
2. Hold only the three kinds NTF-F-005 lists.

**D3. Where the notification rules live**
1. **`packages/core/src/notifications/`, as pure functions. Recommended, taken.** The timing,
   quiet hours, recipients, dedupe keys, push payload, subscription pruning, browser capability
   check and notification centre grouping are all pure, so they get core's 95% coverage gate and
   the mocked-clock tests the exit gate asks for. The minute job, server actions and service worker
   only load data, call these functions and do I/O.
2. Inside the `notifications` feature module and `server/internal`. Harder to test without the
   app, and the logic would be split across three places.

**D4. Time zones in `packages/core`** (4.5 lets core import only zod, date-fns and uuid)
1. **Small helpers on the built-in `Intl.DateTimeFormat`, no new dependency. Recommended, taken.**
   They convert between an instant and an institution's local date and time, and are tested on
   Asia/Kolkata and on a zone with daylight saving (ACAD-F-001 forbids assuming NIT Trichy).
2. Add `@date-fns/tz` to core's allowed imports. Needs a 4.5 change.

**D5. Counting push failures** (6.5: "deleted after 3 consecutive 404/410 responses")
1. **Only 404 and 410 add to `failure_count`. A success resets it to 0. Any other result (429,
   5xx, 413, a timeout) leaves it unchanged. Recommended, taken.** A busy push service says nothing
   about whether the subscription still exists.
2. Any other result also resets the count, reading "consecutive" strictly.

**D6. Who receives group notifications**
1. **Recommended, taken:**
   - Changes (posted and revoked) go to active members who follow the group timetable
     (GRP-F-020).
   - Announcements go to every active member.
   - "Your class group moved to Semester II" (GRP-F-051) goes to every active member of the new
     group, as a `group_change` notification.
   - The author of a change or announcement isn't notified about it.
2. Everyone in the group gets every kind, the author included.

**D7. Notification text and strings** (4.7: all strings in `messages/en.json`)
1. **Core returns a message key and values; the minute job renders them with next-intl's
   `createTranslator` on the server. Recommended, taken.** Core holds no user-facing text, and
   ICU plurals give "in 1 minute" and "in 10 minutes". After rendering, the title is cut to 80
   characters and the body to 200 (6.5) with "…" at the end.
2. Build the text in core. Breaks 4.7.

**D8. Proving journey 8 (push) in CI**
A real push travels through Google's push service, which a CI browser can't be relied on to reach.
1. **Recommended, taken:**
   - The browser subscribes for real (Chromium, notification permission granted), and the
     subscription is saved through the real server action.
   - The test calls the tick with a mocked time.
   - With test hooks on, the tick's sender records each payload instead of sending it.
   - The test hands the recorded payload to the service worker with the DevTools protocol
     (`ServiceWorker.deliverPushMessage`).
   - The service worker's test hook confirms the notification was shown with the right title,
     body and URL.
   - Delivery through a real push service is proven at UAT on the Owner's phone.
2. Send through the real push service from CI. Flaky, and needs network access to Google.

**D9. Turning on test hooks** (a mocked time on a production build)
E2E runs against `next build && next start` (14.1), so `NODE_ENV` is `production` there.
1. **A new server variable `E2E_TEST_HOOKS`. Recommended, taken.** When it's `1`, the tick
   accepts an `x-test-now` header and the recording sender (D8) is used. `env.ts` refuses to start
   when `E2E_TEST_HOOKS` is set and `VERCEL_ENV` is `preview` or `production`, and a unit test
   proves it. It's added to 20.1 and `.env.example`.
2. Mock time with a fake clock injected at build time. A second build in CI costs minutes.

**D10. How pg_cron reaches the tick**
1. **A migration schedules `attendo-tick` (`* * * * *`). It runs `net.http_post` with the URL and
   headers read from Supabase Vault, and `timeout_milliseconds := 55000`. Recommended, taken.**
   - Vault secrets per project: `tick_url`, `cron_secret` (20.1 already says Vault), and, on
     staging only, `vercel_bypass_secret`. Staging is a protected preview (SEC-S-019), so the call
     sends `x-vercel-protection-bypass` as well.
   - pg_net's default 5-second timeout would drop the call while a slow tick still runs, hence
     the 55-second timeout.
   - The migration schedules the job only when the Vault secrets exist, so local databases and CI
     never call out.
2. A GitHub Actions schedule. Its minimum is every 5 minutes and it's often late, which misses
   the 60-second target in 16.2.

**D11. Logging the tick to `audit_log`** (SEC-S-011 says service-role use is "logged to audit_log")
1. **Every run writes `job_runs` (OPS-N-004). `audit_log` gets a row only when a run deletes
   subscriptions (`push_subscriptions.pruned`, with the count in `metadata`). Recommended, taken.**
   One audit row a minute would be about 1,440 rows a day, kept 2 years (PRV-P-007), for no
   security value.
2. One `audit_log` row for every run.

**D12. iOS install guidance on a real iPhone** (exit gate)
The Agent has no iPhone.
1. **The guidance is built and tested with iOS user agents, and the evidence file says "not
   verified on a real iPhone" unless the Owner checks it at UAT. Recommended, taken.** The exit
   gate allows this.
2. Hold the stage until someone checks it on an iPhone.

### Spec clarifications (taken along with the plan)

- a. Body text: the spec gives one line for group changes, announcements and friend requests. That
  line is the notification title. A change's `note`, if any, is the body; the others have no body.
- b. Group change text (GRP-F-011 gives only the cancelled ones):
  - cancelled: "DSA on Tue is cancelled";
  - room change: "DSA on Tue moved to room B201";
  - time change: "DSA on Tue moved to 2:00 PM";
  - extra class: "Extra DSA class on Tue at 2:00 PM";
  - revoked cancellation: "Update: DSA on Tue is back on";
  - revoked extra class: "Update: the extra DSA class on Tue is off";
  - other revoked changes: "Update: the change to DSA on Tue was withdrawn".

  The day reads "today", "tomorrow", "on Tue" (within the next 6 days) or "on Tue, 22 Sep".
- c. A revoked change notifies only members whose "posted" notification was delivered before the
  revoke. A change posted and revoked during someone's quiet hours notifies them about neither.
- d. Held notifications are delivered at the end of the quiet period, with `fire_at` set to that
  time, if they're still relevant then:
  - class start: the class hasn't started (the title counts the minutes left);
  - change: its date hasn't passed and it isn't revoked;
  - announcement: not hidden;
  - friend request: still pending.
- e. Quiet hours with the same start and end time hold nothing. Settings refuses to save them.
- f. `notification_prefs` that is null means the defaults in 6.6. Stored prefs that fail
  validation mean every kind is off (rule 0.4.9 fails closed), and the job counts it.
- g. A reminder without `remind_at` doesn't notify. Its body is "Due today" when it fires on its
  due date, and "Due {date}" otherwise (for example a 23:59 reminder sent just after midnight).
- h. Notification URLs:
  - reminder: `/app/tasks?tab=reminders`;
  - class start: `/app/classes` (to mark attendance);
  - group change, group move and announcement: `/app/groups/{groupId}`;
  - friend request: `/app/friends`.
- i. The minute job sends push only for rows its own insert created
  (`on conflict do nothing returning id`). Overlapping ticks, or two runs of the same minute, can't
  send a notification twice.
- j. Retention (PRV-P-007): the daily job deletes notifications older than 60 days.
- k. Web Push options: urgency `high` for reminders and class starts, `normal` otherwise. TTL:
  - class start: until the class starts;
  - reminder: 1 hour;
  - change: until the end of its date;
  - announcement: 1 day;
  - friend request: 7 days.

  The tag is `{kind}:{refId}`, so a revoke replaces the change it updates on the device.
- l. Push subscription input is validated with Zod (strict, SEC-S-007) and the endpoint allow-list
  (SEC-S-013). The table also has a `check` constraint with the same host list, so a direct
  insert through the REST API can't bypass the server action.

---

## Strings (for `apps/web/messages/en.json`, added in TG4)

The keys are in `packages/core/src/notifications/messages.ts`. `{day}` is `today`, `tomorrow`,
`week` or `later`; the job formats `{date}` as `EEE` for `week` and `EEE, d MMM` for `later`
(0.6), and `{time}` as `h:mm a`.

| Key (`notifications.push.`…) | English (ICU) |
|---|---|
| `reminder.title` | `{title}` |
| `reminder.dueToday` | `Due today` |
| `reminder.dueOn` | `Due {date}` |
| `reminder.markDone` | `Mark done` |
| `classStart.title` | `{subject} in {minutes, plural, one {# minute} other {# minutes}}` |
| `classStart.room` | `Room {room}` |
| `groupChange.cancelled` | `{subject} {day, select, today {today} tomorrow {tomorrow} other {on {date}}} is cancelled` |
| `groupChange.roomChange` | `{subject} {day, select, today {today} tomorrow {tomorrow} other {on {date}}} moved to room {room}` |
| `groupChange.timeChange` | `{subject} {day, select, today {today} tomorrow {tomorrow} other {on {date}}} moved to {time}` |
| `groupChange.extraClass` | `Extra {subject} class {day, select, today {today} tomorrow {tomorrow} other {on {date}}} at {time}` |
| `groupChange.changed` | `{subject} {day, select, today {today} tomorrow {tomorrow} other {on {date}}} has changed` |
| `groupChange.revokedCancelled` | `Update: {subject} {day, select, today {today} tomorrow {tomorrow} other {on {date}}} is back on` |
| `groupChange.revokedExtraClass` | `Update: the extra {subject} class {day, select, today {today} tomorrow {tomorrow} other {on {date}}} is off` |
| `groupChange.revokedOther` | `Update: the change to {subject} {day, select, today {today} tomorrow {tomorrow} other {on {date}}} was withdrawn` |
| `groupChange.note` | `{note}` |
| `groupMoved.title` | `Your class group moved to {semester}` |
| `announcement.title` | `{group}: {title}` |
| `friendRequest.title` | `{name} sent you a friend request` |

`groupChange.changed` covers a room or time change saved without its new value, which TG3's
checks should make impossible.

---

## Versions (looked up 11 Dec 2026)

| Package | 3.3 major | Pin | Task group |
|---|---|---|---|
| `zod` | 4 | 4.6.7 | TG2 (core) |
| `vitest`, `@vitest/coverage-v8` | | 5.1.2 | TG2 (core) |
| `web-push` | 3 | 4.0.0 | TG4 (D1) |

If Stage 0 TG6 has already pinned a different zod or vitest by the time TG2 merges, TG2 takes
TG6's pins.

---

## Task groups (one PR each, about 400 changed lines excluding tests and generated files)

Every PR runs the 15.5 gates locally, fills in the PR template, gets a reviewer pass in a fresh
context, updates the CLAUDE.md map when it adds a folder or key file, and ticks STATUS.md.

**TG1 `docs/stage5-plan`: this plan**
- Files: `docs/stages/stage-05-plan.md`; CLAUDE.md map row.
- Proof: docs only, reviewed in the PR.

**TG2 `feat/stage5-core-notifications`: notification rules in `packages/core`** (built now)
- IDs: NTF-F-001 (capability check), NTF-F-002 (subscription rules), NTF-F-003, NTF-F-004
  (planning and dedupe), NTF-F-005, NTF-F-006 (grouping), SEC-S-007, SEC-S-013, PERF-N-012, rule
  0.4.9, GRP-F-011 (revoke text), GRP-F-051 (move notification).
- Needs: nothing unmerged. Until Stage 0 TG6 merges, the PR carries a minimal stand-in for the
  `packages/core` package files (`package.json`, `tsconfig.json`, `eslint.config.js`,
  `vitest.config.ts`, `src/index.ts`). When both are ready, the merge keeps TG6's versions and adds
  this module's export and the zod dependency.
- Files, all in `packages/core/src/notifications/`:
  - `time.ts`: instant to local date and minutes, local date and time to instant, day arithmetic
    (D4);
  - `prefs.ts`: the 6.6 schema (strict, for writes), the tolerant reader (clarification f), the
    defaults, and the kind-to-preference mapping;
  - `quiet-hours.ts`: the quiet period containing an instant, overnight wrap, and the hold rule
    (D2);
  - `plan.ts`: `planNotifications(input)`. It gets every user's context and the candidate
    reminders, class occurrences, group changes, group moves, announcements and friend requests
    for the window as arrays. It indexes them by user and group with maps (no per-user queries,
    PERF-N-012) and returns drafts with `fireAt`, dedupe key, URL, message keys and push options,
    plus the users it skipped. Also `eventLookbackStart`: how far back the job loads group events,
    so items held over quiet hours are found;
  - `messages.ts`: the message keys and their values (D7);
  - `payload.ts`: the Web Push payload (version, id, title, body, URL, tag, "Mark done" action),
    text fitting to 80 and 200 characters, and push options (clarification k);
  - `subscriptions.ts`: the endpoint allow-list, the subscription input schema, and the result
    rule (D5);
  - `capability.ts`: push support state, mapped to NTF-601, NTF-602 and NTF-603, with iPhone and
    iPad detection;
  - `centre.ts`: the last 60 days grouped by local day, newest first, with unread counts;
  - `index.ts`, `CLAUDE.md`.
- Proof: Vitest, 95% line and branch coverage. Test names carry the IDs:
  - the exit gate's `class_start` timing test with a mocked clock: fires exactly `minutes_before`
    ahead, inside the 2-minute window only, not on other days, with "in 1 minute" pluralised;
  - quiet hours: 22:00 to 07:00 and same-day windows; boundaries at exactly `from` and `to`; a
    class at 07:05 delivered at 07:00 "in 5 minutes"; a class at 06:30 dropped; reminders never
    held;
  - every kind with its preference off sends nothing (rule 0.4.9); invalid stored prefs send
    nothing;
  - group recipients (D6), the author excluded, revoke rules (clarification c);
  - the allow-list accepts the four hosts and rejects `http:`, look-alike hosts
    (`fcm.googleapis.com.evil.example`), user info, ports and IP addresses (SEC-S-013);
  - subscription results: 2 × 410 then a success resets; 3 × 404/410 deletes; 500 and 429 change
    nothing;
  - capability: iPhone and iPad in a browser tab give NTF-603, denied gives NTF-601, missing APIs
    give NTF-602;
  - centre grouping across midnight in Asia/Kolkata, with items older than 60 days left out;
  - a planning run with 2,000 users finishes well under the 10-second budget (the staging load
    test is Stage 10).

**TG3 `feat/stage5-db`: tables, policies and the cron schedule**
- IDs: NTF-F-002, NTF-F-004, SEC-S-003, SEC-S-013, SEC-S-023, 6.5, 6.7, 6.8, PRV-P-007, D10.
- Needs: Stage 0 TG9 (base schema, `job_runs`, sync triggers) and the Stage 1 sync RPCs.
- Files:
  - one migration with:
    - `push_subscriptions` (6.5) with the endpoint host `check` (clarification l), `user_agent` at
      most 200 characters, and the index on `user_id`;
    - `notifications` (6.5) with the dedupe key, both 6.8 indexes, `kind` and `ref_type` checks,
      and `title` and `body` length checks;
    - `reminders` (6.4, synced): 4.4.2 columns, sync triggers, the `(user_id, sync_seq)` index;
    - RLS per 6.7:
      - subscriptions: own rows (select, insert, delete);
      - notifications: own rows to select, and only `read_at` to update (column grant); inserts
        by internal jobs only;
      - reminders: own select, writes through `sync_push` only;
  - a second migration that adds `reminders` to `sync_push` and `sync_pull`
    (`create or replace`, never an edit of an applied migration);
  - a third migration that schedules `attendo-tick` from Vault secrets (D10), and does nothing
    when they're missing;
  - `packages/db` types regenerated; `packages/sync` Dexie schema version bump for `reminders`.
- Proof: pgTAP, for every policy and grant:
  - owner allowed, another user denied, anon denied;
  - a user can't insert a notification;
  - a user can't change a notification's title;
  - a non-allow-listed endpoint is refused by the `check`;
  - the dedupe key refuses a duplicate;
  - `sync_push` and `sync_pull` round-trip a reminder;
  - the cron migration schedules nothing without Vault secrets.

  The RLS coverage check stays green.

**TG4 `feat/stage5-tick`: the minute job**
- IDs: NTF-F-003, NTF-F-004, NTF-F-005, OPS-N-004, PERF-N-012, SEC-S-005, SEC-S-011, D1, D9, D11.
- Needs: TG2, TG3, Stage 0 TG11 and TG12 (env, guard, logger), and the Stage 3 effective
  timetable and `isClassDay` (5.4, 5.5).
- Files:
  - `apps/web/src/app/api/internal/tick/route.ts`: POST only, `runtime = "nodejs"`,
    `maxDuration = 60`, the cron secret guard;
  - `apps/web/src/server/internal/notifications/`:
    - `load.ts`: batched queries with the service role. Users with their institution's time
      zone and prefs; reminders due yesterday or today; class occurrences for today and tomorrow
      built from the Stage 3 effective timetable on class days only; group events since
      `eventLookbackStart`. No per-user queries;
    - `run.ts`: plan, insert with `on conflict do nothing returning id`, render with
      `createTranslator`, send, apply results, prune, write `job_runs` with counts (planned,
      inserted, sent, failed, pruned, skipped users), and the `audit_log` row (D11);
  - `apps/web/src/server/internal/push/`:
    - `send.ts`: `web-push` with VAPID from `env.ts`, a 5-second timeout and at most 20 sends
      at a time;
    - `recording-sender.ts`: for E2E only (D8);
    - `web-push.d.ts` (D1);
  - `env.ts`: VAPID variables required from this stage; `E2E_TEST_HOOKS` (D9);
  - `/api/internal/daily`: the 60-day notification clean-up (clarification j);
  - ADR-0021 row for `web-push` 4.0.0; `.env.example`; 20.1 row for `E2E_TEST_HOOKS`.
- Proof:
  - unit tests with a fake database and sender: guard, dedupe on a second run, results applied,
    `job_runs` counts, `x-test-now` refused without test hooks, env refusal on
    preview and production;
  - a local load script (`scripts/load-tick.ts`) with 2,000 seeded users finishes in under
    10 seconds against `supabase start`. The number goes in the evidence file.

**TG5 `feat/stage5-push-client`: subscribing and the service worker**
- IDs: NTF-F-001, NTF-F-002, NTF-F-007, SEC-S-010, SEC-S-013, NTF-601, NTF-602, NTF-603.
- Needs: TG2, TG3, the Serwist service worker from Stage 1, and Stage 1 sync.
- Files:
  - `apps/web/src/features/notifications/`:
    - `hooks/use-push.ts`: capability (TG2), permission request on a user tap only, subscribe
      with `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, unsubscribe;
    - `server/subscriptions.ts`: save and remove actions. Zod and the allow-list, the user from
      the session, never from the input;
    - `components/ios-install-steps.tsx`: "Add Attendo to your Home Screen to get notifications",
      with the Share and "Add to Home Screen" steps;
  - `apps/web/src/sw/notifications.ts`:
    - `push`: parse the payload, show the notification;
    - `notificationclick`: focus an open Attendo tab and navigate it, or open the URL. Only
      same-origin paths are accepted;
    - "Mark done": queue a sync op that sets `done_at`, then the Background Sync `attendo-sync`.
      If Background Sync isn't supported, it syncs on the next open;
    - a test hook that's compiled in only when `E2E_TEST_HOOKS` is set at build time;
  - the NTF-601 to 603 messages and help entries.
- Proof:
  - unit tests for the hook states;
  - action tests: own user only, a refused endpoint, unknown keys refused;
  - service worker handler tests with mocked `clients` and `registration`: focus versus open,
    a cross-origin URL refused, "Mark done" queues one op.

**TG6 `feat/stage5-settings-centre`: Settings › Notifications and the notification centre**
- IDs: NTF-F-001, NTF-F-002, NTF-F-006, 8.12, 9.12.
- Needs: TG2, TG5, the Stage 1 settings shell, `packages/ui`.
- Files:
  - `features/settings` Notifications section:
    - the push switch with its states, blocked help and iOS steps;
    - one switch per kind;
    - minutes before (5, 10, 15) for class starts;
    - quiet hours (on or off, from, to);
    - this device's and other devices' subscriptions, each with "Remove".

    Prefs are saved through sync (`user_preferences`).
  - `/app/notifications`:
    - the list from TG2 grouping, with day headings, unread dots and "Mark all as read";
    - tapping opens the URL and marks the item read;
    - the empty state (Pentose, "Nothing new", "Reminders and class updates show up here.");
    - loading and error states;
    - cursor paging at 50 (0.6).
- Proof: Testing Library for every state, axe in both themes, keyboard access.

**TG7 `feat/stage5-reminder-sheet`: the minimal "New reminder" sheet**
- IDs: NTF-F-001 (the in-context prompt), 5.8 (reminder fields). Undo toasts (TSK-U-001) come
  with Stage 6.
- Needs: TG3, TG6, Stage 1 sync.
- Files: a sheet with title (at most 120), date and optional time. It saves through sync with a v7
  ID. After the first reminder, it shows "Get a notification when it's due?", which opens the
  push flow. It's reachable from the command menu "New reminder" and the Home reminders card when
  those exist. Stage 6 replaces the entry points with the full Reminders tab.
- Proof: component tests; the prompt shows once, never on page load.

**TG8 `test/stage5-e2e-close`: journey 8, docs and evidence**
- IDs: 14.2 journey 8, SEC-S-030, 0.3.
- Needs: TG2 to TG7.
- Files:
  - `e2e/push.spec.ts` (journey 8, D8);
  - the threat model rows for push (spoofed endpoints, payload privacy, cron secret, replay);
  - `docs/traceability.md` rows;
  - `docs/error-codes.md` (NTF-601 to 603 already in 17);
  - `docs/stages/stage-05-evidence.md`, STATUS.md, a changeset.
- Proof: journey 8 green in CI; traceability check green.

---

## Owner steps (dashboards only; never paste values in chat)

- TG4: generate one VAPID key pair for staging and one for production in your own terminal
  (`pnpm dlx web-push@4.0.0 generate-vapid-keys`). Put them in Vercel: Preview gets the staging
  pair, Production gets the production pair. The names are `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (`mailto:` your support address).
- TG3: in each Supabase project's Vault, add `tick_url` (that project's `/api/internal/tick`
  address), `cron_secret` (the same value as Vercel's `CRON_SECRET` for that environment) and, on
  staging only, `vercel_bypass_secret`.
- UAT: on your phone, install Attendo, turn on notifications, create a reminder for two minutes
  ahead, and turn on class alerts for a class within the next 15 minutes. You should receive both.
  If you have an iPhone, check the "Add to Home Screen" steps (D12).

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journey 8 passes | TG8 |
| `class_start` timing test passes with a mocked clock | TG2 (unit), TG8 (end to end) |
| iOS install guidance verified on a real iPhone, or documented as not verified | TG5 tests, UAT (D12) |
| UAT: a reminder and a class alert arrive on a phone | Owner, after TG8 |

## Risks

- **Vercel free usage.** The tick runs 43,200 times a month. Hobby includes 1,000,000 function
  invocations, 4 active CPU-hours and 360 GB-hours of provisioned memory a month
  (vercel.com/docs/plans/hobby, read 11 Dec 2026). Waiting on the database doesn't count as active
  CPU, but 4 CPU-hours is tight:
  - At 30 ms of active CPU per tick it's about 22 minutes a month. At 300 ms it's about 3.6
    hours, which would leave nothing for the rest of the app.
  - TG4 therefore makes a tick with no due work exit after one batched query, and records its
    CPU time in the evidence file.
  - If a tick costs more than 50 ms of active CPU, I stop and ask (spec 0.5) with option: let a
    SQL function in pg_cron check for due work first, and call Vercel only then.
  - The free-tier runbook gets a line to check active CPU monthly.
- **Stage order.** Stages 0 to 4 are being built at the same time. TG3 to TG8 can't start until
  their "Needs" merge, and the effective timetable interface may differ from what TG4 assumes.
  TG2 takes already-built class occurrences (refId, subject short name, date, start time, room) so
  only the TG4 loader adapts.
- **Push on iOS** works only for a Home Screen app on iOS 16.4 or later, and Apple may throttle
  delivery. The 16.2 target (95% of class starts within 60 seconds) is measured from send time on
  our side.
- **Background Sync** isn't in Safari or Firefox. "Mark done" then syncs on the next open, and the
  reminder shows as done straight away from IndexedDB.

## Verification

- TG2 now: `pnpm lint`, `pnpm typecheck`, `pnpm test` (with core's 95% coverage), `pnpm knip` and
  `pnpm format:check` pass on a fresh install.
- End of stage: the 15.5 gates on a fresh clone, journey 8 green, the load script under
  10 seconds, then the Owner's UAT on a phone.
