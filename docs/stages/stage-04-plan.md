# Stage 4 plan: Class groups, roles, moderation (release 0.4.0)

- Status: Draft, 10 Dec 2026. Written while Stage 0 is still open, because the Owner asked on
  10 Dec for every stage to be prepared in parallel and for the Agent to take the recommended
  option on every decision without waiting ("make the best possible decision ... do not ask for
  any approval"). Each decision below names the option taken. The Owner can change any of them
  when reviewing this plan; nothing here is merged until then.
- Delivered early, in the same pull request as this plan: TG2 (the pure rules in `packages/core`,
  with tests) and the super admin bootstrap runbook. Everything else waits for the stages it
  builds on (see "Entry and dependencies").
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## Context

Stage 4 turns Attendo from a personal tracker into a class tool: a class rep creates a group,
classmates and verified teachers join with codes, the rep keeps the group timetable and posts
changes (cancelled, room, time, extra class) that show up in every follower's day, and reps and
teachers post announcements. Teachers get an aggregate view that never shows a single student.
Members report bad announcements, and the first slice of the staff console (MFA, role-based
navigation, Reports, Users with role grants and teacher verification, the audit log) lets
moderators act on them.

Sources read: spec 0.2 to 0.6, 4.2 to 4.6, 5.1, 5.4, 5.5, 5.9, 6.0 to 6.3, 6.5, 6.7, 6.8, 7,
8.2 (ONB-F-004, ACAD-F-002), 8.5 (TT-F-002, CAL-F-010), 8.6, 8.7 (group_change, announcement),
8.16, 9.12, 11 (SEC-S-003 to 009, 018, 023), 13.1 (PERF-N-008, 009, 012), 14.1 to 14.3, 15.5,
15.6, 17, 18 (Stages 1 to 5), 19.1; `docs/stages/stage-00-plan.md`; `seed/institution_nitt.csv`
and `seed/nitt_mca_terms.csv`.

### Scope (spec 18, Stage 4)

| Item | IDs |
|---|---|
| Class group tables | 6.3 |
| Groups | GRP-F-001, 002, 003, 010, 011, 020, 030, 031, 040, 050, 051 |
| Privacy | GRP-P-001 |
| Following the group timetable | TT-F-002 (and 5.4 step 2) |
| Teacher verification flag | section 7, `profiles.is_teacher_verified` |
| Reports | 6.3 `reports`, `create_report`, SEC-S-018 (20 a day) |
| Console foundation | SEC-S-005, SEC-S-006, CON-F-002, CON-F-004 (role grants, teacher verification, suspend), CON-F-008 |
| Super admin bootstrap | section 7, `docs/runbooks/bootstrap-super-admin.md` |

Out of scope (later stages): group notifications and their texts (Stage 5, NTF-F-003; Stage 4
stores what Stage 5 needs), the console Overview, Feedback, Packs, Flags and System sections
(Stages 8 and 9), scheduling a deletion from the console (Stage 8, DATA), profile reports from
Friends (Stage 8, FRN-F-006: the report table and RPC already accept `profile`).

### Entry and dependencies

Spec 0.2 says Stage 4 starts after Stage 3 is accepted. Working in parallel, these are the pieces
each task group needs before it can merge:

| Needs | From | Used by |
|---|---|---|
| Base migration: enums (`group_role`, `change_kind`), `profiles`, `platform_roles`, `has_platform_role()`, `audit_log` and its insert-only trigger | Stage 0 TG9 | TG3 to TG5 |
| `packages/core` scaffold (Vitest, coverage gate) | Stage 0 TG6; Stage 3 PR #13 created one meanwhile | TG2 |
| Next.js app, proxy, Supabase clients, logger, error codes | Stage 0 TG10 to TG12 | TG6 to TG8 |
| `institutions`, `programmes`, `terms`, `courses` and the seed; Upstash limits and Turnstile; AUTH-109 for suspended users; the app shell | Stage 1 | TG3, TG6, TG8 |
| `subjects.course_id`, `attendance_marks` and the "mark as cancelled" action | Stages 1 and 2 | TG5 (teacher view), TG7 (GRP-F-031) |
| `Slot`, `DayClass`, `personalDay`, `isClassDay`, ACAD-F-002, the timetable editor, the calendar agenda and the iCal feed | Stage 3 (PR #13 for the core rules) | TG2 (stacked on PR #13), TG6, TG7 |

---

## Decisions (spec 0.5; recommended option taken, per the Owner's instruction of 10 Dec)

**D1. Characters in join and teacher codes** (GRP-F-001: "A-Z and 2-9")
1. **Taken. The 32 characters of A-Z and 2-9 without I and O**, like friend codes (6.1). Every
   code still matches "A-Z and 2-9"; none can be misread from a whiteboard (I/1, O/0). 32 symbols
   means a random byte masked to 5 bits picks one without bias. Space: 32^8, about 10^12.
2. All 34 characters of A-Z and 2-9.

**D2. Where "Follow my class group's timetable" is stored** (TT-F-002; 6.3 has no column)
1. **Taken. A new column `class_group_members.follows_timetable boolean not null default true`**,
   changed only through the RPC `set_group_follow`. It syncs across devices, it's on by default
   for new members (GRP-F-020), and Stage 5 needs it on the server ("a change posted or revoked in
   a followed group").
2. A key in `user_preferences`. Mixes group state into a synced personal row and has to be
   cleaned up when a member leaves.
3. On the device only. Phone and laptop would disagree, and Stage 5 couldn't see it.

**D3. Who sees group changes** (5.4 and GRP-F-011)
1. **Taken. Followers only, as 5.4 says**: changes apply to the group slots the student follows,
   and to a personal slot that overrides one of them (D9). Stage 5 notifies the same people.
2. Every member, by matching changes to personal slots of the same course. Not in the spec.

**D4. Two changes for the same class on the same day**
1. **Taken. The newest one replaces the earlier one.** `post_group_change` revokes the earlier
   active change for that slot and date, and `activeChangesOn` in core keeps only the latest, so
   old rows can't disagree. A time change may also carry a new room ("Moved to 2:00 PM", in C3).
2. Combine them (room from one, times from another). Harder to explain in one label.

**D5. Removing reps, and the last rep leaving** (GRP-F-003: "Anyone can leave")
1. **Taken.** Reps remove students and teachers, not other reps; admins can remove anyone (section
   7). The last rep can always leave; if others remain, the app first asks "You're the only class
   rep. Make someone else a rep first?" with "Choose a rep" and "Leave anyway". No automatic
   promotion, because that would be a role change beyond the spec (0.5).
2. Block the last rep from leaving. Contradicts "Anyone can leave".
3. Promote the longest-standing member automatically. A role change the spec doesn't describe.

**D6. Rejoining**
1. **Taken.** A member who left can rejoin with the code. A member the reps removed can't: the
   join answers GRP-501, so the code isn't confirmed to them. An admin can restore them later
   (Stage 9 group tools).
2. Removed members rejoin freely. Makes removal meaningless while the code circulates.

**D7. Teachers and the 3-group limit, and moving to the next semester** (GRP-F-002, GRP-F-051)
1. **Taken.** The limit of 3 counts student and rep memberships of groups that aren't archived;
   teachers teach several classes, so theirs don't count. A teacher code works only for a verified
   teacher; anyone else gets GRP-501. When a group moves to the next semester, students and reps
   move with their roles; teachers don't (they teach that semester's courses) and join the new
   group with its teacher code.
2. Count teachers too, and carry them over. A teacher of three sections would be stuck.

**D8. Teacher view details** (GRP-F-040, GRP-P-001)
1. **Taken.**
   - A sharer is an active student or rep with `share_with_teachers` on, whose subject for that
     course in the group's term has at least one held class. Members with nothing held yet are
     left out, so they don't drag the average to 0 or count towards the 5.
   - Below 5 sharers the RPC returns only `not_enough`, with no count.
   - "Below 75%" uses the institution's `min_attendance_percent` (ACAD-F-001). The five buckets
     stay as the spec draws them; a bound belongs to the bucket above it, with the 5.1 EPSILON.
   - Courses listed: the term's semester courses, plus an elective only once it has 5 sharers,
     so a small elective's existence isn't revealed.
   - Only a verified teacher who is an active teacher of the group can call it.
2. Count every sharing member, held or not.

**D9. What "personal slots for the same subject and time override the group slot" means** (5.4)
1. **Taken.** Same subject, same weekday, and the times overlap. The group's change for that slot
   then applies to the personal slot too, because it's the same class.
2. Same subject and identical start time. A 10:00 personal slot wouldn't override a 10:05 group
   slot, and the student would see DSA twice.

**D10. Which dates a change can be posted for**
1. **Taken. From today to the end of the group's term** (new error GRP-506), and only for a slot
   of that course that runs that day (new error GRP-507). Revoking is allowed until the day has
   passed. Past days aren't rewritten after students marked them.
2. Any date in the term.

**D11. Moderation details** (CON-F-002, AUTH-109)
1. **Taken.**
   - Reasons for hiding, suspending and unsuspending are required and at most 200 characters; the
     author sees the hiding reason.
   - Suspending sets `suspended_until` and revokes the user's refresh tokens
     (`delete from auth.sessions` inside the definer RPC), so they're signed out within the
     access token's lifetime (at most 1 hour). AUTH-109 (Stage 1) then blocks sign-in.
   - Every group write RPC refuses a suspended caller.
   - "Unsuspend" (CON-F-004) clears `suspended_until`, with a reason, audited.
2. Only set `suspended_until`. A suspended user keeps working until their session ends.

**D12. Where the shared rules and schemas live**
1. **Taken. `packages/core`** (`groups/`, `roles/`, `text/links.ts`), with Zod input schemas, so
   client forms, server actions and the console share one definition (14.1 "Contract"). Each
   feature's `schemas.ts` re-exports or composes them. SQL repeats each check (SEC-S-004).
2. Schemas in `apps/web/src/features/*/schemas.ts` only. The console and groups would each keep
   their own copy of the moderation schemas.

**D13. How RPCs report errors**
1. **Taken.** `raise exception using errcode = 'P0001', message = '<CODE>'` with a section 17
   code. Server actions map a known code to its message; anything else is `SYS-900` (0.6).
2. Return `{ ok, code }` rows. Every caller would need to check twice.

**D14. Staff idle timeout** (SEC-S-006: 12 hours)
1. **Taken.** The definer RPC `staff_session_last_active()` reads the current session's
   `refreshed_at` (else `updated_at`, else `created_at`) from `auth.sessions` using the JWT's
   `session_id`. The console layout signs the user out when it's more than 12 hours ago
   (`consoleGate` in core). Supabase's own inactivity timeout is a paid feature (spec 3).
2. A cookie with the last activity time. Anyone holding the cookie jar can rewrite it.

**D15. Showing the TOTP QR code under the CSP** (SEC-S-028)
1. **Taken.** The MFA enrolment page `/console/mfa` adds `img-src data:` to its own CSP, to show
   the QR code Supabase returns as a `data:` SVG. It also shows the secret as text and an
   `otpauth://` link. No other page changes.
2. Secret and link only, no QR code. Harder to set up on a laptop.

**D16. Joining across institutions** (ACAD-F-001)
1. **Taken.** A code works only for a student of the group's institution; anyone else gets
   GRP-501. The programme and term may differ (a senior helping a junior class), because group
   classes only show for courses the student takes.
2. Same institution, programme and term.

**D17. Two new columns on `class_groups`** (6.3)
1. **Taken.** `previous_group_id uuid null` (set by GRP-F-051, so the app and Stage 5 can say
   "Your class group moved to Semester II") and `updated_at`. `name_prefix` isn't stored: the
   default name takes the pack's batch label (`batch_label` in `institution_nitt.csv`), which
   Stage 1 stores with the programme.
2. No new columns; infer the move from names and dates.

### Spec clarifications (proposed with this plan)

- a. New error codes, added to section 17, `docs/error-codes.md`, `messages/en.json` and the help
  pages in TG6 and TG8:
  - `GRP-506` "Changes can only be posted for today or a later day this term." (Group)
  - `GRP-507` "That class isn't on the group timetable for that day." (Group)
  - `GRP-508` "That person isn't an active member of this group." (Group)
  - `CON-953` "Attendo needs at least one super admin." (Console)
- b. Section 14.3 says staff test users with known TOTP secrets exist "on staging only". They're
  also needed on the local database that CI's Playwright runs against. Read it as "local and
  staging, never production" (SEC-S-020 is unchanged).
- c. 6.7 lists class reps writing slots, changes and announcements, and members leaving. Slots
  are written directly under RLS (rep of the group, group not archived). Changes, announcements,
  membership changes and reports go through RPCs (4.6: writes that touch other users' rows),
  so `class_group_members`, `group_changes`, `announcements` and `reports` have no write policies
  for `authenticated`.
- d. Archived groups are read-only (GRP-F-050), but leaving one is still allowed: it's the
  member's own row, and it clears the group from their list.
- e. Audit actions use dotted names: `report.dismiss`, `announcement.hide`, `user.suspend`,
  `user.unsuspend`, `platform_role.grant`, `platform_role.revoke`, `platform_role.bootstrap`,
  `teacher.verify`, `teacher.unverify`, `group.archive` (daily job, one row per run with the
  count), `group.move`. `metadata` holds IDs, roles, days and reasons chosen from fixed lists;
  free-text reasons are stored on the row they explain (`announcements.hidden_reason`), not in
  the audit log (6.5: never personal content).

---

## Data design (TG3 to TG5)

### Tables (6.3, D2, D17)

- `class_groups`: the 6.3 columns, `previous_group_id`, `updated_at`; `join_code` and
  `teacher_code` unique with `check (code ~ '^[A-HJ-NP-Z2-9]{8}$')`; `name` 1 to 60 and `section`
  up to 10 characters; foreign keys to `institutions`, `programmes`, `terms` and `profiles`.
- `class_group_members`: pk (group_id, user_id), `role group_role`, `status` check,
  `follows_timetable`, `joined_at`, `updated_at`; partial index `(user_id) where status = 'active'`
  (6.8); a partial unique index stops a 4th active rep.
- `group_timetable_slots`: weekday 1 to 7, `starts_at < ends_at`, room up to 30, `valid_from`,
  `valid_to >= valid_from`; a trigger checks the course belongs to the group's programme.
- `group_changes`: kind-specific checks matching `groupChangeInputSchema` (cancelled, room and time
  changes name a slot; extra classes have times), note up to 200; index
  `(group_id, date) where revoked_at is null` (6.8).
- `announcements`: title 1 to 80, body 1 to 2,000; index `(group_id, created_at desc) where
  hidden_at is null` (6.8); `hidden_by` references `profiles`.
- `reports`: the 6.3 columns; index `(status, created_at)` for the queue and
  `(reporter_id, created_at)` for the daily limit.
- View `group_member_profiles` (6.7): `id`, `display_name`, `avatar_url` of users who share an
  active group with `auth.uid()`, leaving out profiles with `deletion_requested_at` set (DATA-F,
  Stage 8 relies on it).

### Helper functions (definer, `search_path = public`, stable)

`is_group_member(group_id, roles group_role[] default null)`, `is_active_group(group_id)`,
`is_suspended(user_id)`. Policies call them, which avoids RLS recursion on
`class_group_members`.

### RLS (6.7)

| Table | Select | Write |
|---|---|---|
| `class_groups` | Active members | None (RPCs) |
| `class_group_members` | Active members of the group see its active rows; everyone sees their own row | None (RPCs) |
| `group_timetable_slots` | Active members | Insert, update, delete: active class rep, group not archived, caller not suspended |
| `group_changes` | Active members | None (RPCs) |
| `announcements` | Active members; hidden rows only for their author | None (RPCs) |
| `reports` | Moderator and above; the reporter's own rows | None (`create_report`) |

### RPCs (definer, permission check first, `search_path = public`, granted to `authenticated` only unless noted)

| RPC | Checks (error code) | Effect |
|---|---|---|
| `create_class_group(name, section)` | onboarded, not suspended, within 3 counted groups (GRP-502), caller's current term set | Group for the caller's institution, programme and term; random codes from the D1 alphabet, retried on collision; caller becomes class rep |
| `join_class_group(code)` | `checkJoin` rules: GRP-501, 502, 505; D6, D7, D16 | Insert or reactivate the membership, `follows_timetable = true` |
| `leave_class_group(group_id)` | active member | Status `left` |
| `promote_group_member(group_id, user_id)` | rep or admin (GRP-503), target active student (GRP-508), under 3 reps (GRP-504), not archived (GRP-505) | Role `class_rep`; audited when an admin does it |
| `remove_group_member(group_id, user_id)` | `checkRemove` rules | Status `removed` |
| `set_group_follow(group_id, follows)` | active member | TT-F-002 |
| `post_group_change(...)` | rep, not archived, not suspended; GRP-506, GRP-507; kind fields | Revokes the earlier active change for that slot and date (D4); inserts the change |
| `revoke_group_change(change_id)` | rep of its group, date not past | Sets `revoked_at` |
| `post_announcement(group_id, title, body, pinned)` | rep or teacher, not archived, not suspended, 20 a day per author (SEC-S-018, SYS-429) | Insert |
| `edit_announcement(id, title, body, pinned)` | author, still rep or teacher, not hidden | Update, sets `edited_at` |
| `create_report(target_type, target_id, reason, details)` | member of the target's group (announcement, group) or any signed-in user (profile); 20 a day (SYS-429) | Insert `open` |
| `group_course_aggregates(group_id)` | verified, active teacher of the group | Per course: `not_enough`, or sharers, average, 5 buckets, below the minimum (D8). Same vectors as `aggregateCourse` in core |
| `start_next_semester_group(group_id)` | rep (GRP-503), not archived (GRP-505), the next published term is offered (ACAD-F-002 rule) | New group for the next term, same name pattern and section, new codes, students and reps copied (D7), old group archived, `previous_group_id` set; audited as `group.move` |
| `archive_due_groups()` | granted to `service_role` only; called by `/api/internal/daily` | Archives groups 60 days after their term's `ends_on` in the institution's time zone; returns the count for `job_runs` |
| `staff_report_queue(status, cursor)` | moderator and above | Reports with a safe preview of the target (announcement title and body, group name, profile display name), 50 a page (PERF-N-009) |
| `moderate_report(report_id, action, reason)` | moderator and above (CON-951) | `hide_announcement` (sets `hidden_*`, report `actioned`) or `dismiss`; audited |
| `suspend_user(user_id, days, reason)` / `unsuspend_user(user_id, reason)` | moderator and above; days in 1, 7, 30 | D11; audited |
| `staff_search_users(query, cursor)` | moderator (name and friend code) or admin (also email) | Profile metadata only: display name, friend code, joined, roles, teacher flag, suspended until. Never personal data (section 7) |
| `grant_platform_role(user_id, role)` / `revoke_platform_role(user_id, role)` | `checkRoleChange` rules (CON-951, CON-953) | Audited |
| `set_teacher_verified(user_id, verified)` | admin and above | Audited |
| `staff_session_last_active()` | any platform role | D14 |
| `my_platform_roles()` | signed in | The caller's roles, for the proxy and console layout |

---

## Task groups (one PR each, about 400 changed lines excluding tests and generated files)

Every PR runs the 15.5 gates locally, fills in the PR template, gets a reviewer pass, updates the
CLAUDE.md maps and ticks STATUS.md. Tests name their IDs (0.3).

**TG1 `docs/stage4-plan`: this plan and the bootstrap runbook** (delivered early)
- Files: `docs/stages/stage-04-plan.md`; `docs/runbooks/bootstrap-super-admin.md` (section 7);
  CLAUDE.md map rows.
- Proof: docs only; the map check (Stage 0 TG3) passes.

**TG2 `feat/stage4-core`: pure rules** (delivered early)
- IDs: GRP-F-001, 002, 003, 010, 011, 020, 030, 031, 040, 050, 051, GRP-P-001, TT-F-002, 5.4,
  5.9, section 7, CON-F-002, CON-F-004, CON-F-008, SEC-S-005, SEC-S-006, SEC-S-007, SEC-S-009,
  AUTH-109.
- Files: `packages/core/src/groups/*`, `src/roles/*`, `src/text/links.ts`, the index and
  `packages/core/CLAUDE.md`; `zod` added to `packages/core` (already pinned at 4.6.7 in the Stage 0
  versions table).
- Proof: 124 Vitest cases, 100% line and branch coverage (gate 95%), including the 8.6 acceptance
  case (a cancelled DSA on Tuesday shows "Cancelled" and the prompt, and nothing is marked).
- Built on Stage 3's `dates/`, `timetable/types.ts` and `personalDay` (PR #13), so this branch is
  stacked on that one.

**TG3 `feat/stage4-db-groups`: tables, RLS and the member view**
- IDs: 6.3, 6.7, 6.8, SEC-S-003, SEC-S-023, D2, D17.
- Files: `supabase/migrations/<ts>_class_groups.sql`; `packages/db` types regenerated;
  `supabase/tests/groups_rls.test.sql`.
- Proof (pgTAP), for every policy: an active member allowed; a member of another group denied; a
  member who left or was removed denied; anon denied; the rep allowed to write slots and a student,
  teacher and moderator denied; a rep of an archived group denied; check constraints (codes, times,
  lengths); the 4th rep refused by the index; `group_member_profiles` shows only co-members and
  hides profiles pending deletion. RLS coverage check green.

**TG4 `feat/stage4-db-group-rpcs`: group RPCs**
- IDs: GRP-F-001, 002, 003, 011, 020, 040, 051, GRP-P-001, SEC-S-004, SEC-S-018, D1, D4 to D10,
  D13, D16.
- Files: `supabase/migrations/<ts>_group_rpcs.sql`; `supabase/tests/group_rpcs.test.sql`.
- Proof (pgTAP), per RPC: the allowed caller succeeds; every error code in its row is raised for
  its case; another user's IDs are refused (SEC-S-023); every function sets `search_path`; codes
  match the D1 pattern over 1,000 generated groups; the teacher aggregate returns the core vectors
  (`[50, 65, 72.5, 75, 80, 90]` gives average 72.08, buckets 1, 1, 1, 2, 1, three below 75) and
  `not_enough` for 4 sharers, with no other column filled.

**TG5 `feat/stage4-db-moderation`: announcements, reports, staff RPCs**
- IDs: GRP-F-030, CON-F-002, CON-F-004, CON-F-008, section 7, SEC-S-018 (reports and
  announcements 20 a day), D11, D14, clarification e.
- Files: `supabase/migrations/<ts>_moderation_and_staff.sql`;
  `supabase/tests/moderation.test.sql`, `supabase/tests/staff.test.sql`.
- Proof (pgTAP): each staff RPC allowed for its roles and denied for the others and for anon; an
  admin can't grant admin (CON-951); the last super admin can't be revoked (CON-953); every action
  writes one `audit_log` row with no free text in `metadata`; suspending deletes the user's
  `auth.sessions` rows; the 21st report and 21st announcement of the day are refused; a hidden
  announcement disappears for members and stays for its author.

**TG6 `feat/stage4-groups-ui`: the groups feature**
- IDs: GRP-F-001, 002, 003, 010, 011, 030, 040, 051, GRP-P-001, ONB-F-004, SEC-S-018 (join), 9.12.
- Files: `apps/web/src/features/groups/` (components, hooks, `server/` actions, `queries.ts`,
  `schemas.ts`, `index.ts`); routes `/app/groups`, `/app/groups/[groupId]` (tabs: Timetable,
  Changes, Announcements, Members, and Teacher view for teachers), `/app/groups/join`;
  `messages/en.json` (`groups.*`, `errors.GRP-50x`); help pages for the new codes.
- Behaviour:
  - Join is a server action: Upstash 10 an hour per user; after 3 wrong codes in an hour the form
    adds Turnstile (AUTH-108 on failure).
  - The timetable tab reuses the TT-F-001 editor with the programme's courses.
  - Announcements render through `linkify` with `rel="noopener noreferrer nofollow ugc"`.
  - Every screen has its loading, empty ("Not in a class group"), error and content states.
  - TanStack Query with `staleTime` 60 seconds (PERF-N-008).
- Proof: Vitest and Testing Library for hooks and components (70%); axe on each new page in both
  themes; the join action's rate limit and Turnstile switch unit-tested.

**TG7 `feat/stage4-day-view`: group changes everywhere a day is shown**
- IDs: TT-F-002, GRP-F-011, 020, 031, 5.4, CAL-F-001, CAL-F-010 (changes in the feed).
- Files: `features/timetable` (the follow switch per group), `features/attendance` (Classes:
  "Cancelled by your class rep" and the "Mark as no class?" one-tap prompt), Home "Next class",
  the calendar agenda and the iCal feed all call `effectiveDay`; `ical_feed` returns followed
  group slots and changes.
- Proof: Vitest for the hooks; the iCal test from Stage 3 extended with a cancelled and an extra
  class (cancelled removed, extra present, UIDs stable); journey 6 (TG10).

**TG8 `feat/stage4-console`: console foundation**
- IDs: SEC-S-005, SEC-S-006, CON-F-002, CON-F-004 (search, suspend, unsuspend, role grants,
  teacher verification), CON-F-008, D14, D15.
- Files: `apps/web/src/app/console/` (layout with role-based navigation from `consoleSections`,
  only the sections built so far), `/console/mfa` (enrol and verify), `/console/reports`,
  `/console/users`, `/console/audit`; `features/console/`; proxy and layout use `consoleGate`.
- Behaviour: CON-951 for a section the role doesn't allow; CON-952 until the session is aal2;
  12-hour idle sign-out; lists paginate by cursor, 50 a page; every action confirms first and
  shows the result.
- Proof: unit tests for the actions (each role allowed and denied); axe on every console page.

**TG9 `ops/stage4-jobs`: archiving and the semester move**
- IDs: GRP-F-050, GRP-F-051, OPS-N-004.
- Files: `apps/web/src/server/internal/daily/archive-groups.ts` (calls `archive_due_groups`,
  writes `job_runs` counts and one `group.archive` audit row); the "Start Semester II for this
  group" button and confirmation in TG6's group page.
- Proof: a route test with the cron secret and a fixed clock (2027-02-15 archives the July 2026
  groups, 2027-02-14 doesn't); the GRP-F-051 case at the ACAD-F-002 clock (2026-12-18).

**TG10 `test/stage4-e2e`: journeys and test users**
- IDs: 14.2 journeys 6 and 14 (moderator part), clarification b.
- Files: `scripts/seed-test-users.ts` (rep, student1 to 6, a verified teacher, and
  `moderator@example.com` with a known TOTP secret, local and staging only); a small RFC 6238
  helper in the Playwright fixtures using `node:crypto` (no new dependency); `e2e/groups.spec.ts`,
  `e2e/console-moderation.spec.ts`.
- Journey 6: the rep creates a group, a student joins from a second browser context, the rep
  posts a cancellation for today's DSA, the student sees "Cancelled by your class rep" and the
  prompt, nothing is marked until they tap it, then the mark is "no class".
- Journey 14 (moderator part): the student reports the announcement; the moderator signs in, is
  stopped at MFA, enters the TOTP code, hides the announcement with a reason; the student no
  longer sees it, the author sees "Hidden by a moderator: {reason}", and the audit log shows the
  action.
- Proof: both journeys green on Chromium in CI, and in the nightly set.

**TG11 `docs/stage4-close`: docs, evidence, release**
- Files: section 17 and `docs/error-codes.md` (clarification a); `docs/security/threat-model.md`
  (STRIDE rows for groups, reports and the console: code guessing, IDOR on group IDs, rep abuse,
  teacher re-identification below k, staff account takeover, audit tampering);
  `docs/traceability.md` rows; `docs/stages/stage-04-evidence.md`; STATUS.md; a changeset for
  0.4.0.
- Proof: traceability check (every in-scope ID has a test) and the map check pass.

---

## Exit gates and where they're proven

| Gate | Proven in |
|---|---|
| E2E journeys 6 and 14 (moderator part) pass | TG10 |
| pgTAP for every group policy and RPC passes | TG3 to TG5 |
| UAT with 3 test accounts (rep, student, teacher) passes | The Owner, after TG11 |

### UAT script (the Owner, on staging)

1. As `rep@example.com`: create a group, add Monday to Friday slots, post a room change for
   tomorrow and a cancellation for today, post and pin an announcement.
2. As `student1@example.com`, on a phone: join with the code, see the group timetable in Classes
   with "Room changed to ..." tomorrow and "Cancelled by your class rep" today, tap "Mark as no
   class?", turn off "Follow my class group's timetable" and see only personal slots.
3. As `teacher@example.com` (verified on staging): join with the teacher code; the Teacher view
   shows "Not enough students are sharing yet"; after five students turn on sharing, it shows the
   numbers and no names.
4. Report the announcement as the student; as the Owner (super admin, after the bootstrap
   runbook), enrol TOTP, hide it from Reports, and see the audit log row.

## Owner steps

- Staging and production: run `docs/runbooks/bootstrap-super-admin.md` once each, then enrol
  TOTP at `/console`.
- Staging: verify `teacher@example.com` from Console > Users.
- Review this plan's decisions; any change is applied before TG3 starts.

## Risks

- **Parallel stages:** this plan assumes Stage 0's planned names (`has_platform_role`,
  `audit_log`, the `group_role` and `change_kind` enums). TG2 is stacked on Stage 3's PR #13; if
  that PR changes its shapes, TG2 is rebased in the integration pass before TG3 starts.
- **`auth.sessions` access** (D11, D14): reading and deleting rows there from a definer function
  works on Supabase today. If a platform change blocks it, the fallback is a `staff_activity`
  table written by the console layout, and suspension relies on AUTH-109 alone.
- **Code guessing:** 32^8 codes, 10 joins an hour per user and Turnstile after 3 misses make
  guessing impractical; the threat model records it.
- **Teacher re-identification:** with exactly 5 sharers, a teacher who knows 4 of them could infer
  the fifth's bucket. The spec accepts k = 5; the threat model records it.

## Verification

- Every PR: the 15.5 gates locally, then CI; a clean reviewer pass.
- End of stage: on a fresh clone, `supabase db reset`, `supabase test db`, `pnpm test`,
  `pnpm build`, and the Playwright journeys 6 and 14; then the Owner's UAT.
