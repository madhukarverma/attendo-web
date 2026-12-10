# Stage 8 plan: Friends, data rights, feedback (release 0.8.0)

- Status: Drafted by the Agent on 10 Dec 2026. On 10 Dec 2026 the Owner asked for every decision to
  be made without approval requests, so each recommended option below is taken. The Owner can
  change any of them before the task group that uses it starts.
- Built so far: TG1 to TG4 (this plan and the pure rules in `packages/core`). TG5 to TG12 wait on
  the code listed under "Entry conditions".
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 8 delivers spec 8.11 (Friends), 8.13 (export, import and account deletion), 8.14
(Feedback), the privacy settings (8.12 Privacy) and the console's Feedback section (CON-F-003).
Exit gates (18): E2E journeys 11, 12 and 13 pass; the deletion job is verified on staging; every
PRV-P-* item is reviewed.

Sources read: spec 0, 4.1 to 4.8, 5.1, 5.6, 6.0 to 6.8, 7, 8.7, 8.11 to 8.14, 8.16, 9.12, 11,
12, 13.2, 14.1 to 14.3, 15.2 to 15.6, 16.1, 17, 18 (Stage 8), 20.6; `stage-00-plan.md`;
`STATUS.md`; ADR-0021.

## Entry conditions (what must merge first)

| Needed | From | Used by |
|---|---|---|
| `packages/core` scaffold, Clock, IDs (UUID v5 helper and namespace) | Stage 0 TG6 | TG2 to TG4 (scaffold only, see D1), TG9 (natural-key IDs on import) |
| Base migration: `profiles`, `has_platform_role`, `audit_log`, enums, RLS coverage check, pgTAP in CI | Stage 0 TG9 | TG5 to TG7 |
| Next.js app, env checks, logger, errors, internal job guard | Stage 0 TG10 to TG12 | TG8 to TG11 |
| Sign-in, Turnstile, Upstash, sync engine (`sync_push`, `sync_pull`, Dexie, local write), profile FKs | Stage 1 | TG8 to TG11 |
| `subjects`, `attendance_marks`, attendance formulas (5.1) | Stage 2 | TG5 (friend attendance RPC), TG8 |
| `reports`, `create_report`, `group_member_profiles`, console shell with MFA | Stage 4 | TG5 (report a profile), TG6 (hide from groups), TG11 |
| `notifications`, the tick job and `notification_prefs` | Stage 5 | TG8 (friend request notification) |
| `course_results`, SGPA and CGPA (5.6) | Stage 7 | TG5 (friend grades RPC), TG8 |

---

## Decisions (taken as recommended)

**D1. What to build before Stage 0 merges**
1. **Pure rules in `packages/core` now (TG2 to TG4), with tests at the 95% gate. Taken.** They
   need nothing unmerged: no database, no app. The scaffold files (`package.json`, `tsconfig.json`,
   `vitest.config.ts`, `eslint.config.js`) follow the TG6 plan, so merging with TG6 keeps TG6's
   versions and adds the `./*` subpath export. Each module is one folder under `src/`, with its own
   `index.ts`, so nothing else in core changes.
2. Write the migrations and screens now against unmerged branches. Not taken: the SQL can't run
   without TG9's base migration and the tables of Stages 2, 4, 5 and 7.

**D2. Counting friend requests for the 30-a-day limit** (SEC-S-018 says count the caller's rows)
1. **A table `friend_request_sends (user_id, sent_at)`, written only by `send_friend_request`,
   cleared after 2 days by the daily job. Taken.** Cancelling or declining deletes the request row,
   so counting `friend_requests` lets a send-and-cancel loop get past the limit.
2. Count `friend_requests` rows. Simple, but the loop above works.
3. Add `status` to `friend_requests` and keep answered rows. Changes the unique key's meaning
   (a declined request blocks a new one).

**D3. The error for the 20-pending limit**
1. **A new code `FRN-804` "You have 20 requests waiting for an answer. Cancel one to send
   another." Taken.** `FRN-802` says "Try tomorrow", which is wrong here.
2. Reuse `FRN-802`.

**D4. What "their grades" shows on a friend's page** (FRN-F-003, only when shared)
1. **CGPA, SGPA per term and the letter per course. Taken.** Assessments (internal marks) stay
   private: they're work in progress and not what "grades" usually means.
2. SGPA and CGPA only.
3. Everything in `assessments` and `course_results`.

**D5. What signing in does while a deletion is scheduled** (DATA-F-003)
1. **Signing in shows the banner on every page; only "Keep my account" cancels. Taken.** Someone
   may sign in only to export their data first. Journey 13 presses the button.
2. Any sign-in cancels the deletion.

**D6. Who changes a feedback status in the console** (section 7 says who reads it)
1. **Moderators, admins and super admins read everything and change status; developers read
   without the contact field. Taken.**
2. Admins and super admins only.

**D7. How feedback is written** (6.7: signed in, or anonymous through the server action with
Turnstile)
1. **One RPC, `submit_feedback(payload)`, `SECURITY DEFINER`, called by the server action after
   Turnstile and Upstash. The RPC also enforces 1 a minute and 10 a day per user in SQL, and 200 a
   day for all signed-out sends together. Taken.** The anon key can call the RPC directly and skip
   Turnstile, so the SQL limits are the floor; the threat model records this.
2. Signed-in only. Drops feedback from public error pages.
3. The server action inserts with the service role. Breaks rule 0.4.4.

**D8. Account deletion emails** (3.2: confirmations through `nodemailer`)
1. **Two: one when scheduled (the date and how to keep the account), one after the purge. Taken.**
   Both are short. At this scale the Gmail limit of about 500 a day isn't a concern.
2. One, after the purge.

**D9. What "Include device details" stores** (FDB-F-001; `user_agent ≤ 200`)
1. **Names only, such as "Chrome 131; Android 15", never the full user agent. Taken.** Data
   minimisation (PRV-P-001); the full string helps fingerprinting and adds nothing to triage.
2. The user agent, cut to 200 characters.

### Spec clarifications (taken along with the plan)

- a. Feedback IDs are made on the device (20.6) as random **v4** UUIDs, not v7 (4.4.3 is about
  synced rows). FDB-F-003 shows the first 8 characters, which in a v7 UUID are a timestamp that
  repeats for a whole minute.
- b. `feedback.app_version` and `feedback.user_agent` are nullable (device details off).
  `rating = 0` means no rating.
- c. `FRN-804` (D3) joins section 17, `docs/error-codes.md`, `messages/en.json` and the help pages
  in TG12. The 10-a-day feedback limit shows `SYS-429` (section 17 has no feedback code for it).
- d. Signed-out feedback is rate limited per IP address, with the same numbers as signed-in.
- e. Export format, version 1 (`packages/core/src/data/catalogue.ts`): the columns of 6.4 plus `id`
  and `client_updated_at`; `user_id`, `updated_at`, `sync_seq` and `deleted_at` are left out, and so
  are soft-deleted rows. Lists and JSON are written as JSON text, times as `HH:mm:ss`, timestamps
  in UTC. A change to the format bumps the version.
- f. The CSV guard (SEC-S-016) also adds a quote to a value that already starts with quotes
  followed by a trigger character. That's what lets the import remove exactly one quote and get
  every value back.
- g. Import "Merge" treats a row that was deleted on the device as absent, so the import brings it
  back. Journey 12 needs this: the deletion is newer than the export, so "newer wins" alone would
  keep it deleted. A tie keeps the device copy. "Replace this table" never removes a device row
  that the file names, even if the file's copy was skipped.
- h. Import recomputes natural-key IDs (4.4.3) for the signed-in person. Other IDs are kept.
  `sync_push` must refuse an upsert whose ID belongs to another user (`SYNC-203`, SEC-S-023); this
  becomes a pgTAP case in the sync tests (Stage 1) if it isn't one already.
- i. Each chosen file is at most 10 MB, a zip included; each zip entry is checked against its
  uncompressed size before it's inflated, and the whole zip may inflate to at most 50 MB.
- j. "Re-authentication within the last 5 minutes" is checked in SQL from the access token's
  `amr` timestamps. The client checks the same rule first, to ask for the password (or Google)
  again before showing the form.
- k. "Hidden from search and groups immediately": the search RPC, friend pages and the
  `group_member_profiles` view filter `deletion_requested_at is null`. Search also leaves out
  suspended users.
- l. `data_requests.status` is one of `scheduled`, `cancelled`, `completed`. An export is logged
  as (`export`, `completed`) for the DPDP record.
- m. The purge: feedback rows keep their content for the 2-year retention (PRV-P-007) but lose
  `user_id` and `contact`; avatar files are removed from Storage; `audit_log` gets
  `account.purged`. This needs `audit_log.actor_id` to have no foreign key, or the insert-only
  trigger blocks the cascade (check in TG6, raise with TG9's owner if it has one).
- n. The `friend_request` notification (8.7) is computed by the tick job from requests created in
  its window, only for people with `notification_prefs.friend_requests` on (rule 0.4.9).
- o. The daily job also deletes feedback older than 2 years and `friend_request_sends` rows older
  than 2 days.
- p. Blocking (FRN-F-005) stays a direct insert into `user_blocks` under RLS (6.7); an insert
  trigger removes any friendship and pending requests between the two.
- q. The deletion banner date is the daily run that will delete the account (03:00 IST on the
  first day after the 7 days are up), shown in the institution's time zone.

---

## Task groups (one PR each, about 400 changed lines excluding tests)

Every PR runs the 15.5 gates locally, fills in the template, gets a reviewer pass, updates the
CLAUDE.md map, and leaves merging to the Owner's merge pass.

**TG1 `docs/stage8-plan`: this plan.** Done.

**TG2 `feat/stage8-core-friends`: friend rules** (FRN-F-001, FRN-F-002, FRN-F-003, FRN-F-004,
FRN-F-005, PRV-P-009). Done.
- `packages/core/src/friends/`: friend-code reading, the search query (both a name prefix and an
  exact code when the input could be either), `decideSendRequest` (the order of checks the RPC
  copies), who may accept, decline or cancel, the ordered friendship pair, the sections of a
  friend's page, and when to show the sharing notice.
- Proof: vectors per rule, including the limits at 19/20 and 29/30, a hidden profile never
  revealed by a limit, blocks, other institutions, and uuid sort order.

**TG3 `feat/stage8-core-data`: export, import and deletion rules** (DATA-F-001, DATA-F-002,
DATA-F-003, SEC-S-016, SEC-S-007). Done.
- `packages/core/src/data/`: the export catalogue, cell encoding with the formula guard, the zip's
  `profile.json`, file checks (DATA-851, DATA-853), `planImport` (merge and replace, skipped rows
  with reasons, conflicts, parents first), the deletion rules (DELETE, 5-minute re-auth, the 7 days,
  the banner date) and time zone helpers.
- Proof: journey 12 as a unit test (export, delete a subject, Merge, restored); a 5,000-value
  round trip of the guard; daylight saving days; every skip reason.

**TG4 `feat/stage8-core-feedback`: feedback rules** (FDB-F-001, FDB-F-002, FDB-F-003, CON-F-003).
Done.
- `packages/core/src/feedback/`: the form schema (strict, v4 ID, rating or 10 characters, email),
  the stored row, device names from a user agent, the reference, the error-code URL parameter, and
  console access per role.

**TG5 `feat/stage8-db-friends`: friends schema and RPCs** (FRN-F-001 to FRN-F-006, SEC-S-018,
SEC-S-023)
- One migration: `friend_requests`, `friendships`, `user_blocks`, `friend_request_sends` (D2), the
  6.8 index, RLS per 6.7, the block trigger (clarification p), the view `friend_profiles`.
- RPCs (`SECURITY DEFINER`, `search_path = public`, checks first):
  - `search_students(prefix, code)`: same institution, not hidden, not blocked either way, at most
    20; the prefix matched with `starts_with(lower(display_name), lower(prefix))`, never `LIKE`
    with raw input;
  - `send_friend_request(id, to_user)`, `respond_friend_request(id, action)`,
    `cancel_friend_request(id)`, `remove_friend(user_id)`: the TG2 order of checks;
  - `friend_page(user_id)`, `friend_attendance_summary(user_id)` (present and held per active
    subject; the client applies 5.1), `friend_grades(user_id)` (D4): each re-checks friendship and
    the share flag on every call, so turning a toggle off hides data at once (FRN-F-004).
- Proof: pgTAP for every policy and RPC (owner, other user, anon), the TG2 vectors replayed in SQL,
  the limits, blocks both ways, hidden and suspended profiles, a stranger's IDs on every RPC.

**TG6 `feat/stage8-db-data-rights`: deletion and data requests** (DATA-F-003, DATA-F-004,
PRV-P-004)
- Migration: `data_requests` (clarification l); `request_account_deletion()` (amr check,
  clarification j), `cancel_account_deletion()`, `log_data_export()`; `group_member_profiles` and
  search filtering (k); `purge_due_accounts()` callable only by the service role, used by the daily
  job; a pgTAP check that every table referencing a user cascades, except `feedback` (set null) and
  `audit_log` (no key).
- Proof: pgTAP for each RPC (stale sign-in refused, double request idempotent, cancel), cascade
  coverage, the purge's 7-day boundary.

**TG7 `feat/stage8-db-feedback`: feedback schema and console RPCs** (FDB-F-001, FDB-F-002,
CON-F-003)
- Migration: `feedback` (clarification b), `submit_feedback` (D7, SQL limits), the console RPCs
  `console_list_feedback(filters, cursor)` (50 per page, contact hidden from developers) and
  `console_set_feedback_status(id, status)` (D6, writes `audit_log`).
- Proof: pgTAP for each role, the limits, the anonymous path, the developer view.

**TG8 `feat/stage8-friends-ui`: Friends screens and Privacy settings** (FRN-F-001 to FRN-F-006,
PRV-P-009, 8.12 Privacy)
- `apps/web/src/features/friends`: `/app/friends` (search with 300 ms debounce, requests in and
  out, friends list, empty state from 9.12), `/app/friends/[userId]` (TG2 sections, attendance
  with the 5.1 display rules, grades per D4, remove, block, report through `create_report`), the
  sharing notice at the first request; Settings › Privacy (toggles, blocked users); the
  `friend_request` notification in the tick job (n); strings in `messages/en.json`.
- Proof: hook and component tests (loading, empty, error, content); Playwright journey 11 with
  two browser contexts; axe on both pages in both themes.

**TG9 `feat/stage8-data-export-import`: Settings › Data** (DATA-F-001, DATA-F-002, SEC-S-016)
- Export: final push, fresh pull, `exportTable` per table, papaparse `unparse` (its own formula
  escaping off, because core already guards), `profile.json`, `README.txt` from messages, fflate
  zip, `log_data_export()`.
- Import: choose files or a zip (size checks, clarification i), papaparse parse, header and
  manifest checks, the preview from `planImport` (rows per table, skipped rows with reasons,
  conflicts, the mode per table), then local writes in plan order.
- Proof: unit tests for the wiring (zip bomb refused, 10 MB edge); Playwright journey 12.

**TG10 `feat/stage8-account-deletion`: delete, keep, purge** (DATA-F-003, DATA-F-004)
- Settings › Account › Delete account: re-auth if the sign-in is older than 5 minutes, type
  DELETE, server action calls the RPC, sends the first email (D8) and signs out everywhere.
- The banner with "Keep my account" (D5); the daily job's purge step in
  `server/internal/daily` (service role: `auth.admin.deleteUser`, Storage removal, second email,
  `job_runs` counts); the console's "schedule deletion" for DATA-F-004 lands with CON-F-004 in
  Stage 9.
- Proof: unit tests for the action and the job step; Playwright journey 13 (cancel by "Keep my
  account"; then fast-forward the daily job with a test clock); the job run on staging with a
  `example.com` test user, recorded in the evidence file.

**TG11 `feat/stage8-feedback-ui`: the form and the console section** (FDB-F-001 to FDB-F-003,
CON-F-003)
- Settings › Feedback and "Report this problem" on every error screen (`?code=` read with
  `parseErrorCodeParam`); device details shown before sending; Turnstile, then Upstash 1 a minute
  and 10 a day (FDB-902, SYS-429), then the RPC; the success state with the reference.
- `/console/feedback`: filters (status, category, rating), detail, status changes, "copy
  reference"; navigation per role.
- Proof: action tests (Turnstile fail, each limit, anonymous); component states; Playwright with
  a moderator and a developer.

**TG12 `docs/stage8-close`: codes, privacy review, evidence, UAT**
- Section 17 and `docs/error-codes.md` (FRN-804), help pages, `/privacy` (cookies unchanged; the
  deletion and export flows described), the threat model rows for friends, data and feedback
  (SEC-S-030), the traceability rows, a PRV-P-001 to PRV-P-010 review table with where each is met,
  `stage-08-evidence.md`, STATUS.md, a changeset for 0.8.0.
- UAT (Owner): find a classmate, send and accept, toggle sharing, export and import, schedule and
  keep a deletion, send feedback and see it in the console.

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| Journey 11 (friends, sharing on and off) | TG8 |
| Journey 12 (export, delete, Merge, restored) | TG3 (unit), TG9 (Playwright) |
| Journey 13 (schedule, keep; schedule, purge) | TG10 |
| Deletion job verified on staging | TG10, recorded in TG12 |
| PRV-P-* reviewed | TG12 |

## Risks

- **Waiting on other stages.** TG5 to TG11 can't start until Stages 0, 1, 2, 4, 5 and 7 merge.
  The core rules are written so the SQL and screens copy them; if an earlier stage names something
  differently, the RPC adapts and the core vectors stay.
- **Merging with Stage 0 TG6.** Both create `packages/core`. The merge keeps TG6's scaffold and
  adds the `./*` export and the three module folders.
- **Direct RPC calls skip Turnstile** (D7). The SQL limits cap the damage, and the console's
  Feedback list shows the volume.
- **Email limits.** Deletion emails share Gmail's daily allowance with auth emails. At one batch of
  students this is far below the limit; the free-tier guard (OPS-N-006) counts sends.

## Verification

- Now: `pnpm --filter @attendo/core test` (95% gate), lint, typecheck, knip, format.
- Each later PR: the 15.5 gates, pgTAP, the Playwright journey of its TG.
- End of stage: journeys 11 to 13 on the full set, the staging purge run, and the Owner's UAT.
