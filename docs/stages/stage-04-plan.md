# Stage 4 plan: Class groups, roles, moderation (release 0.4.0)

- Status: Waits for the Owner's approval. Written by the Agent on 1 Jan 2027.
- It replaces the draft of 10 Dec 2026 in pull request 15, written before Stages 0 to 3 existed.
  That draft's tested rules are reused, not written again.
- Stage 2 waits for the Owner's test, the backups and release 0.2.0; Stage 3 is built and merges
  after it. As in Stage 3, the Owner's wish of 30 Dec to work side by side goes before 0.2 item 8:
  from the approval on, groups are built and reviewed on their branches at once. But for this plan,
  nothing of Stage 4 merges before 0.3.0 is out, so that release holds only what was tested.
- Each pull request merges once its checks are green (the Owner's approval of 11 Dec 2026).
- Progress is tracked in [STATUS.md](STATUS.md), not in this file.

## In short

- **What students get:** a group for their class, joined with a code; the class's timetable without
  typing it in; "Cancelled by your class rep. Mark as no class?" in Classes, and new rooms, new times
  and extra classes wherever a day shows; class tests and deadlines in everyone's calendar;
  announcements, which they can report.
- **What teachers get:** a class's attendance in totals, only from students who chose to share, and
  only once five do. Never a name.
- **What the Owner gets:** a staff console behind an authenticator app: reports, users, roles, and a
  log of every staff action.
- **What it needs from the Owner:** the approval, one prepared statement in Supabase and an
  authenticator app on the phone (about 10 minutes, once for staging and once for the real site), and
  a test at the end.
- **How it's built:** 16 task groups in four waves. Up to five are built at once, in folders of their
  own ([the map](#what-can-be-built-side-by-side)). Most new tests join the real parts together
  ([the list](#integration-tests)).
- **What it leaves for later:** notifications of changes and announcements (Stage 5: until then a
  student sees them on opening Attendo), profile reports and deletions from the console (8), the
  console's other pages (9).

## Context

Attendo is still for one student alone. `/app/groups` says "on the way", onboarding's fourth step only
finishes, and `/console` is closed to everyone, since nobody can enrol a second factor. The database
has the profile's flags (`share_with_teachers`, `is_teacher_verified`, `suspended_until`), the staff
roles and the audit log since Stage 0, all unused. Stage 3 put the answer to "which classes does this
day have" in one place, `dayPlan`, which Home, Classes, the calendar and the calendar link all ask.
Stage 4 teaches that one place about the class group, so every screen follows it.

Sources read: spec 0, 4.2 to 4.8, 5.4, 5.5, 5.9, 6.0 to 6.8, 7, 8.2, 8.5 to 8.7, 8.11 to 8.13, 8.16,
9.6 to 9.12, 11 to 14, 15.2 to 15.6, 17, 18 (Stages 3 to 9); the Stage 3 plan and what was built of
it (pull requests 124 to 138); STATUS.md; the threat model; ADR-0008, 0010, 0015, 0036, 0038; the
draft in pull request 15.

**Checked on 31 Dec 2026, on the code of all of Stage 3 together and a local Supabase:**
- The draft's 124 tests pass with today's Node and Vitest. Its rules on codes, membership, changes,
  the teacher's numbers, roles and links stand. Its schemas use Zod inside `packages/core`, and its
  day's rules repeat what `dayPlan` does since Stage 3: both move onto what is there.
- **The draft's 12-hour limit for staff wouldn't have worked.** It read when Supabase last renewed the
  session. Opening the site renews it first, so after 13 idle hours it said "active now". It needs a
  record of its own (clarification r).
- Ending a suspended student's sessions from a database function works: the next renewal is refused at
  once. A token that is already out still works for up to an hour, so each function that others see
  the result of checks the suspension itself (clarification t).
- The first authenticator code someone enters ends their sessions on other devices. Their unsent marks
  stay there and sync after the next sign-in. The runbook says so.
- A daily job inside the database can be set up by a migration (clarification n).
- The draft let every member read the teacher code. And today's rules would let an admin read every
  profile and the audit log with a password alone, without the second factor. Nobody has a staff role
  yet, so nothing is exposed; both are closed here (clarifications b and r).
- The second factor is on in both hosted projects and off in the local stack, which TG4 changes. The
  site's content policy already allows the QR code.

---

## Decisions (numbered options, the recommended one first)

**D1. One release or two**
1. **All of it as 0.4.0, after one test. Recommended.** What a rep writes (a group's name, a note, an
   announcement) reaches a whole class, so the way to report and hide it goes out on the same day.
2. Groups, timetable and changes first, as 0.4.0; announcements, the teacher's view and the console
   after it. Classmates see cancelled classes sooner, but it takes two releases and two tests, and
   until the second nobody can report what a rep writes.

**D2. A student's own timetable and the class group's** (Stage 3 ships first, so many will have typed
one in)
1. **Both count, and the student can switch over in one tap. Recommended.** As 5.4 says, an own class
   of the same subject at the same time goes before the group's, and the rep's changes still apply to
   it. When both exist, the timetable's page offers "Use my class group's timetable", which removes the
   own classes of the subjects that the group has, with Undo. A rep gets the other way: "Start from my
   timetable" makes theirs the group's, so nobody types it twice.
2. Only what 5.4 says. Less to build, but a class that the rep moves to another weekday then shows
   twice for everyone who had typed it in, until each of them deletes theirs.

**D3. Class tests and deadlines from the rep** (CAL-F-001, CAL-F-010 and 5.5 speak of a class group's
events, but the spec has no table and no screen for them)
1. **Build them small: a rep adds an exam, a deadline or an event with the calendar's own form, and it
   shows in every member's calendar, in Home's "Exams" and in the calendar link. Recommended.** Not a
   holiday: one tap of a rep would call off a day for the whole class. For that there is "Cancelled",
   class by class.
2. Leave them out. A rep announces a class test, and each student adds it to their own calendar.

**D4. How a teacher gets in** (section 7 has teachers in a group, but the spec has no sign-up for them;
onboarding asks for a semester and at least one subject)
1. **As everyone does: they sign up, choose the semester they teach and tick their courses. Then you
   check who they are and press "Verify teacher" in the console, and the rep's teacher code works for
   them. Recommended.** Nothing extra to build; the help says how.
2. "I teach here" in onboarding, which skips the semester and the subjects. Tidier for teachers, but
   Home, Classes, the timetable and the calendar then each need a version without them.

### Spec clarifications (taken along with the decisions)

Codes and members:
- a. Codes use A-Z and 2-9 without I and O, as friend codes do (6.1): none is misread from a board.
- b. Only reps see the two codes, through a function of their own; the group's row doesn't give them
  to anyone.
- c. The limit of 3 groups counts those where the student is a student or a rep, and that aren't
  archived. Teachers teach several classes, so theirs don't count.
- d. A code works for students of the group's college, whatever their programme or semester. An unknown
  code, a teacher code without the check of D4, another college's and that of a group the student was
  removed from all get GRP-501, so nobody learns which it was. Who left can come back.
- e. Reps remove students and teachers, not each other; an admin can remove anyone. When the only rep
  leaves, the app first asks to make someone else one; "Leave anyway" stays, since anyone can leave.
  A group without a rep gets one from an admin: a person's page in the console lists their groups with
  "Make class rep" (TG13).
- f. Following is a column of the membership (`follows_timetable`, on from the start), so it is the
  same on every device and Stage 5 can read it. It covers classes and their changes. Class tests and
  deadlines (D3) reach every active member, so nobody misses an exam by using their own timetable.

The day:
- g. Changes reach those who follow the group (5.4). The rep's class is the student's when the subject
  has the same course or, for a subject typed by hand, the same code. That is the rule by which
  "Add from my programme's courses" knows what a term has. Classes of courses the student doesn't take
  stay away.
- h. "Same time" in 5.4 means the same weekday and overlapping times, so 10:00 and 10:05 are one class.
  Someone in several groups (an elective's, say) can follow each of them; a class that two of them
  have counts once, from the group joined first.
- i. The newest change of a class on a day replaces the one before; a new time can bring a new room.
  Revoking gives the plain class back.
- j. Changes are posted for today up to the term's last day (GRP-506), for a class that takes place
  then (GRP-507), and can be revoked until the day is over. Past days stay as students marked them.
- k. An extra class also shows on a weekend or a college holiday, since the rep chose that date. On a
  day off of the student's own it doesn't.
- l. A rep's edit of the group's timetable counts from today on; the days before keep what they had
  (`valid_from`, `valid_to`). A new class counts from the term's start. Changes already posted for the
  coming weeks move to the edited class, or are revoked when its weekday changes.
- m. "3 classes today, 1 marked", "Next class" and the calendar link leave out a cancelled class.
  Classes, Swipe and the calendar's agenda show it, crossed out, with the prompt or the label. When
  all of a day's classes are cancelled, Home says "No classes today: cancelled by your class rep".

The group's life:
- n. The daily clean-up runs inside the database, by `pg_cron`, not through `/api/internal/daily`
  (4.3): it needs no secret, and it also works on staging, whose routes are behind Vercel's sign-in.
  It archives groups 60 days after their term and at last clears sync records older than 30 days
  (STATUS, open issue). It writes its `job_runs` row. The route stays for the jobs that send email (Stage 8). An
  ADR records it.
- o. An archived group can be read and left, nothing else. Its timetable goes on counting for the days
  of its own term, so late corrections in Classes (ACAD-F-002) still find their classes.
- p. GRP-F-051: students and reps move with their roles; teachers join the new group with its code. A
  member who hasn't moved to the new semester themselves sees nothing of it in Classes until they do.
  Two reps who press at once get one new group.

Teachers, staff and posts:
- q. The teacher's numbers come from students and reps with sharing on and at least one class held.
  Below five, the answer is only "not enough", without the count. Averages are whole percents.
  "Below 75%" uses the college's own minimum (ACAD-F-001). An elective is listed only once five
  share it. The switch stands in Settings › Privacy, which opens with it, and on the group's page.
- r. Every staff read and action goes through one check, `is_staff(roles)`: the role, the second factor
  in this session, and console use or a code within the last 12 hours (SEC-S-006), kept in
  `staff_sessions`. After that the console asks for a code again; the rest of Attendo stays open, since
  staff are students too. Policies that ask only for the role today move to it.
- s. Staff without a second factor in their session are sent to `/console/mfa` to set it up or enter a
  code (CON-952); everyone else still gets a 404.
- t. A suspension stops posting, joining and changing groups at once, and holds for every way in: email,
  Google and email links (AUTH-109). A page that is open signs out when its session next renews,
  within the hour; until then it only syncs the student's own marks, which nobody else sees. Marks
  still on the device stay there and sync once the suspension ends. Their own calendar link goes on.
- u. An announcement can be edited, pinned and hidden, not deleted (8.6 has no delete). A report about
  a group covers its name, its changes and its events; the moderator then suspends whoever wrote it.
  Why someone was suspended is kept in `suspensions` (new in 6.5), which only moderators and above
  read: 6.5 bars it from the audit log, and a student can read their whole profile row.
- v. Limits in SQL (SEC-S-018): 20 announcements a day per author, 20 reports, and 5 new groups a day,
  which the spec doesn't name.
- w. New codes: GRP-506 "Changes can only be posted for today or a later day this term.", GRP-507 "That
  class isn't on the group timetable for that day.", GRP-508 "That person isn't an active member of
  this group." and CON-953 "Attendo needs at least one super admin." The first group to show a code
  adds its message, its help text and its row in `docs/error-codes.md` together, as the tests ask.
- x. Names now show to classmates, so the rule against unreadable characters also covers a name that is
  written straight through the API or comes with a sign-up (STATUS, open issue of Stage 1 TG4).
- y. Groups are shared data (ADR-0008): fresh for 60 seconds, shown without a connection as last seen,
  and changed only with one.
- z. Tests make their own staff on the local stack, enrol a factor and work out its code from the
  secret on the screen. No staff account with a known secret exists on staging (14.3), nor anywhere.

---

## Versions

No new package. The codes in tests are made with `node:crypto`.

---

## What can be built side by side

Groups of one wave touch different folders, so each can have its own thread and branch. A wave starts
when the groups it needs are built and reviewed. Until Stage 3 is on `main`, branches start from pull
request 138's, which holds all of Stage 3 but the calendar link and the landing page.

| Wave | Groups at once | Needs |
|---|---|---|
| 1 | TG2 rules, TG3 groups in the database, TG4 staff in the database, TG5 components | The approval; to merge, 0.3.0 released |
| 2 | TG6 posts and reports in the database, TG7 what the screens read and write, TG8 the console | TG6: TG3, TG4. TG7: TG2, TG3. TG8: TG2, TG4, TG5 |
| 3 | TG9 the group's pages, TG10 timetables, TG11 the day everywhere, TG12 announcements and teachers, TG13 reports and groups in the console | TG9, TG11, TG12: TG5, TG6, TG7. TG10: TG5, TG7. TG11 also Stage 3's calendar link. TG13: TG6, TG8 |
| 4 | TG14 journeys, TG15 landing page and help, then TG16 the close | The groups before |

Which group owns which files:

| Group | Its own folders and files |
|---|---|
| TG2 | `packages/core/src/groups/`, `roles/`, `text/links.ts`, `calendar/day-plan.ts`, `calendar/events.ts` |
| TG3, TG4, TG6 | A migration and a pgTAP file each; TG4 also `supabase/config.jsonc` |
| TG5 | `packages/ui/`; in `apps/web/src/lib/`, what several modules now need (its section) |
| TG7 | `features/groups/` (its data, hooks and server actions), `features/calendar/hooks/` and its `event-form.tsx`, `src/lib/pwa/kept-pages.ts`, `src/server/rate-limit.ts` |
| TG8 | `features/console/`, `src/app/console/`, `src/proxy.ts`, `src/lib/routing/`, `features/auth/server/` and its `screen-params.ts`, `e2e/staff.ts` |
| TG9 | `features/groups/components/` (list, create, join, members, changes), `src/app/app/groups/`, `features/onboarding/components/`, `src/app/(auth)/onboarding/`, `features/academics/components/` |
| TG10 | `features/timetable/` |
| TG11 | `features/attendance/`, `features/calendar/components/`, `src/server/ical/`, `packages/core/src/calendar/ical/` |
| TG12 | `features/groups/components/` (announcements, reporting, the teacher's view: files of its own), `features/settings/` |
| TG13 | `features/console/components/reports/`, `src/app/console/reports/`, a person's groups on their page |
| TG14 | `e2e/`'s two new journeys; `scripts/seed/test-users.ts` |
| TG15 | `features/public-site/`, `e2e/landing-pictures.spec.ts` |

- **One module looks at another in one direction only:** academics, then groups, timetable, calendar,
  attendance and Home. Where two would need each other, the page puts one into the other: the group's
  timetable is `timetable`'s editor inside the group's page, a class test's form is `calendar`'s there,
  and the form to join is `groups`' inside onboarding and the semester move. So no form is written
  twice.
- **Some files get a line from several groups:** `messages/en.json` (each group its own block), the
  spec's sections 4.3, 6, 14.3 and 17 (where a clarification changes them), `e2e/routes.ts` (the
  pages under axe, from the group that builds the page), the page of Settings' sections (TG9 puts
  the form to join into Academics, TG12 adds Privacy), `docs/traceability.md`,
  `docs/error-codes.md`, the maps, the generated database types (made again at each merge) and the
  lists in `000_rls_coverage.test.sql`, `050_role_matrix.test.sql` and `integration/access.test.ts`.
  TG7 makes the module's `index.ts`, its word lists and the group page's tabs, with a place for each
  part of wave 3.
- **Merging goes one at a time**, through the thread that keeps the releases, as in Stage 3. Only that
  thread writes STATUS.md, the tracker and the version. A migration gets a new timestamp just before
  it merges: staging refuses one that is older than the last it has.
- **What goes to a smaller model:** finding things, moving words and map rows, taking pictures. Rules,
  SQL, security, screens and reviews don't.

---

## Integration tests

Most of this stage's new tests run the real parts together, in `apps/web/integration/` (ADR-0038):
the database with its access rules, Supabase Auth, the server actions and the sync engine are real.
A stage about who may do what to whom is what that set is for: each test has a rep, members, a
stranger and, where it matters, a teacher or staff with sessions of their own.

| What is joined | What it proves | Group |
|---|---|---|
| Every group table and function, asked by a member, someone removed, a stranger, a visitor, a teacher and staff | Only members read a group; only reps change it; a removed member loses it at once; nobody but reps gets a code | TG3, TG6 |
| The join form, its limits and the database | The third wrong code brings the bot check, the eleventh try in an hour is refused, and every reason not to be let in reads the same | TG7 |
| A rep's page, the database and a member's device | A cancelled class shows in Classes, Home, the calendar and the link; nothing is marked until the student taps; revoked, it is back; without a connection the last known day stays | TG11 |
| The same day on screen and in the calendar link | The link, read with a parser that isn't ours, has the moved class once, the extra one and not the cancelled one; after the student stops following, only the group's class tests are left | TG11 |
| Two groups with the same course | The class shows and counts once, with the changes of the group joined first; the other group's own classes show too | TG7 |
| An own timetable, the group's and a second device | No class twice; "Use my class group's timetable" and its Undo reach the other device; "Start from my timetable" gives a class what the rep had | TG10 |
| An edit of the group's timetable with changes posted ahead | Last week keeps its classes, next week's change follows the edited one | TG3, TG10 |
| Six students with real marks and a teacher | The numbers match core's; once the fifth stops sharing, "not enough"; no answer ever holds a student's ID or name | TG12 |
| A staff password without the second factor, with it, and after 12 idle hours | Through the pages and straight through the API: nothing, all that the role allows, nothing | TG4, TG8 |
| A suspension, the student's open page and every way to sign in | Posting is refused at once; when the session renews, the page signs out and keeps its marks; email, Google's callback and an email link say AUTH-109 with the date; afterwards the marks arrive | TG8 |
| A report, the console and three readers | Hidden for the class at once, still there for its author with the reason, and one line in the audit log | TG13 |
| The group's move to the next semester and a student's own, in either order | One new group; each member ends in it, with the right classes on each side of the move | TG9 |

- Journeys 6 and 14 run in the browser with two and three people, on every pull request in Chromium
  (`@smoke`; 14.2 asks for less) and every night in all four.
- pgTAP keeps what 14.1 asks: an allow and a deny for every policy and function.
- Unit tests stay for section 5's rules, and most come with the draft. A component test is for a state
  that no other test reaches. Nothing gets a second test in another layer only to raise a number.
- The coverage gates stay (14.1), and so does every test there is.

---

## Database functions

All group tables are read-only through the API: every change goes through one of these (4.6), which
checks the caller first, refuses who is suspended, and is granted to signed-in users only. Errors come
back as their section 17 code.

| Function | Who | Also refuses, or does |
|---|---|---|
| `create_class_group` | Students with a semester: onboarding's step 4 comes before its end | GRP-502; 5 a day. Makes both codes; the caller becomes rep |
| `join_class_group` | The same; the teacher code only for verified teachers | GRP-501, 502, 505 |
| `leave_class_group`, `set_group_follow` | Members | Leaving works in an archived group too |
| `promote_group_member`, `remove_group_member` | Reps; admins from TG6 on, which has `is_staff()` | GRP-503, 504, 505, 508; an admin's goes to the audit log |
| `group_codes` | Reps | GRP-503 |
| `save_group_slot`, `end_group_slot`, `adopt_timetable` | Reps | GRP-503, 505, TT-401; clarification l |
| `post_group_change`, `revoke_group_change` | Reps | GRP-503, 505, 506, 507, TT-401 |
| `save_group_event`, `delete_group_event` | Reps | GRP-503, 505, CAL-411; no holidays (D3) |
| `post_announcement`, `edit_announcement` | Reps and teachers; the author edits | GRP-503, 505; 20 a day |
| `create_report` | Members, about their group and its posts | 20 a day |
| `group_attendance` | Verified teachers of the group | "Not enough" below five (GRP-P-001) |
| `start_next_semester_group` | Reps | GRP-503, 505; only once ACAD-F-002 offers the move |
| `run_daily_jobs` | Only `pg_cron` | Archives groups, deletes sync records and `job_runs` older than 30 days (6.5), writes its `job_runs` row; one part that fails doesn't undo the others |
| `staff_enter` | Staff with the second factor | Notes the console's use; false after 12 idle hours, until the next code |
| `staff_users`, `staff_user` | Moderators (name, friend code); admins (email too) | Never personal data (7). TG6 adds a person's groups |
| `suspend_user`, `unsuspend_user` | Moderators and above | 1, 7 or 30 days, with a reason kept in `suspensions`; not staff by a moderator. Audited |
| `grant_platform_role`, `revoke_platform_role` | Admins (moderator, maintainer, developer); super admins (all) | CON-951, CON-953. Audited |
| `set_teacher_verified` | Admins and above | Audited |
| `staff_reports`, `resolve_report` | Moderators and above | Hide with a reason, or dismiss. Audited |

The audit log holds IDs, roles, days and codes, never what someone wrote (6.5): the reason for hiding
stays on the announcement, the one for a suspension in `suspensions`.

---

## Task groups (one PR each, about 400 changed lines excluding tests and generated files)

Every PR follows the Stage 3 routine: the 15.5 gates locally, the PR template, a reviewer pass in a
fresh context, its rows in `docs/traceability.md`, a new code's texts (w), the maps in the same PR, and
a changeset when a student can see the change. A group that grows well past 400 lines is split into parts.

**TG1 `docs/stage4-plan`: save the plan**
- Files: this plan; the CLAUDE.md map row.
- Proof: docs only, reviewed in the PR, merged once the Owner approved: the one part of this stage that
  doesn't wait for 0.3.0.

**TG2 `feat/stage4-core`: the rules of 5.4, 5.9 and section 7** (wave 1)
- IDs: 5.4 (step 2), 5.9, section 7, GRP-F-001 to 003, GRP-F-010, GRP-F-011, GRP-F-020, GRP-F-031,
  GRP-F-040, GRP-F-050, GRP-F-051, GRP-P-001, SEC-S-009; clarifications a, c, e, g to m, q.
- Files in `packages/core/src/`, from pull request 15:
  - `groups/`: codes, who may do what, a change's and an announcement's checks (as `Checked`, like a
    class's and an event's: Zod stays in the features), the teacher's numbers, when a group archives;
  - `calendar/day-plan.ts`: `StudentDays` can bring the followed groups' classes and changes, in the
    order they were joined. One rule keeps a class from counting twice, for an own class and a group's
    as for two groups' (h). The plan then says for each class what the rep changed, and names the
    cancelled ones apart, so that what counts classes stays as it is. No second function beside it;
  - `calendar/events.ts`: the source `class_group`;
  - `roles/`: which console pages a role opens and which roles it grants, for the pages of this stage;
  - `text/links.ts`: the links in an announcement, http and https only.
- Proof: the draft's vectors; 8.6's acceptance case; every rule of g to m on seed dates, a holiday and
  a Saturday among them; every test of Stage 3's day passes unchanged for a student without a group.

**TG3 `feat/stage4-db-groups`: groups, timetable, changes and events** (wave 1)
- IDs: 6.3, 6.7, 6.8, GRP-F-001 to 003, GRP-F-010, GRP-F-011, GRP-F-020, SEC-S-003, SEC-S-004,
  SEC-S-007, SEC-S-018, SEC-S-023, GRP-501 to 508; D2, D3; clarifications a to f, i, j, l, v.
- Files, in one migration: `class_groups`, `class_group_members`, `group_timetable_slots`,
  `group_changes` and `group_events` (new in 6.3, D3) with checks, indexes and read rules for active
  members; the view `group_member_profiles` (name and picture only, without accounts about to be
  deleted); the functions above from `create_class_group` to `delete_group_event`. `join_class_group`
  locks the caller's profile row, so two joins at once can't make a fourth group, and a promotion
  locks the group, so there is no fourth rep. Admins get their part of the two member functions in TG6.
- Proof, in pgTAP: every policy and function allowed and refused; a stranger's IDs; codes of 1,000
  groups; deleting an account by hand still works, also a rep's. The integration set's first row, and
  `access.test.ts` with a third list, tables that a group shares.
- The deployed 0.3.x keeps working on the new schema: it asks for none of it.

**TG4 `feat/stage4-db-staff`: staff sessions, users and roles** (wave 1)
- IDs: section 7, CON-F-004, CON-F-008, SEC-S-005, SEC-S-006, SEC-S-020, AUTH-109, CON-951, CON-953;
  clarifications r, t, x, z.
- Files: `staff_sessions`, `suspensions` (whose, by whom, how long, why; for moderators and above) and
  `is_staff()`; the staff policies of Stages 0 and 1 moved to it; the
  functions above from `staff_enter` to `set_teacher_verified`; the rule for names (x); the second
  factor on in the local stack; `docs/runbooks/bootstrap-super-admin.md`, from pull request 15, with
  what enrolling does to other devices.
- Proof: each function for each role, with and without the second factor and after 12 hours; an admin
  can't make an admin; the last super admin stays; one audit row per action, without a word anyone
  wrote; a suspended student's session can't be renewed.

**TG5 `feat/stage4-ui-kit`: the components still missing** (wave 1)
- IDs: 9.2, 9.6, 9.11, A11Y-N-001, A11Y-N-002.
- Files in `packages/ui/src/components/`, each with stories for every state: a switch; a small bar
  chart with "Show as table" (9.11), for the teacher's view; a class's states in the week grid
  (moved, cancelled, from the group), each with a word, never colour alone. Two parts move to
  `apps/web/src/lib/`, since modules can't take them from one another: Settings' question before
  what can't be taken back (`confirm-note.tsx`), for the groups and the console, and sign-up's bot
  check (`turnstile.tsx`, `use-bot-check.ts`), for the form to join.
- Proof: contrast in both themes, the story checks with axe and new baselines, the keyboard, 44 px.

**TG6 `feat/stage4-db-posts`: announcements, reports, the teacher's numbers** (wave 2)
- Needs: TG3, TG4.
- IDs: 6.3, 6.7, GRP-F-030, GRP-F-040, GRP-F-050, GRP-F-051, GRP-P-001, CON-F-002, CAL-F-010,
  OPS-N-004, PRV-P-007, SEC-S-018; clarifications n to q, u, v.
- Files, in two migrations if one grows too long: `announcements` and `reports`; the functions above
  for them, for the teacher's numbers and for the next semester; the admins' part of the two member
  functions, and a person's groups in `staff_user`; `run_daily_jobs` and its schedule at 03:00 in
  India, with an ADR; `ical_feed` with the followed groups' classes and changes and every group's
  events. `purge_sync_applied_ops` refuses all but the service role, which the scheduler isn't: its
  grants alone guard it from here on.
- Proof: the 21st post and report of a day refused; a hidden post gone for members and there for its
  author; the teacher's numbers equal to core's vectors, and "not enough" with four; groups of the
  July 2026 session archived on 15 Feb 2027 and not on the 14th; the job run as the scheduler runs it,
  without a user, and one failing part beside the others; the feed as before for a student
  without a group.

**TG7 `feat/stage4-group-data`: what the screens read and write** (wave 2)
- Needs: TG2, TG3.
- IDs: 4.5, 4.6, 5.4, GRP-F-002, GRP-F-020, PERF-N-008, PERF-N-012, SEC-S-007, SEC-S-018, AUTH-108,
  SYS-429; clarifications d, g, y.
- Files:
  - `features/groups/`: the student's groups with their classes, changes and events as one query of
    shared data, for every screen; the server actions, with their schemas; the module's `index.ts`,
    words and tabs;
  - `useStudentDays` and `useDaysSoFar` bring the followed groups' classes and every group's events
    along, so Classes, Home and the calendar have them without a line of their own. As with the
    timetable, Classes and Home don't wait for a group on a new device, and nothing jumps when it
    comes;
  - the join limits: 10 an hour, and the bot check after 3 wrong codes;
  - `calendar`'s form takes the kinds it offers and is exported, for the rep's tests and deadlines;
  - the group's page kept for use without a connection, one copy for all groups, like a subject's.
- Proof: the join row and the two-groups row of the table above; a page of 0.3.0 still open beside
  the new version loses nothing; the page budgets.

**TG8 `feat/stage4-console`: the console, users and roles** (wave 2)
- Needs: TG2, TG4, TG5.
- IDs: 8.16, CON-F-004, CON-F-008, SEC-S-005, SEC-S-006, AUTH-109, CON-951, CON-952, CON-953,
  PERF-N-009; clarifications r, s, t.
- Files: `/console` with the pages its reader's role allows; `/console/mfa`; `/console/users` (search,
  suspend, teacher, roles) and `/console/audit`, 50 rows at a time; the proxy lets
  staff without the second factor reach only `/console/mfa`, and sends a suspended student to sign in;
  Google's callback and the email links check a suspension with sign-in's own code and bring its date
  to the sign-in page, which shows it only if it is a date. The reports page shows its empty state
  until TG13. `e2e/staff.ts` signs a moderator in with a code (z), for the pages under axe.
- Proof: the staff and suspension rows of the table above; every action refused for each role that may
  not do it; axe on each page in both themes; a 404 for everyone who isn't staff.

**TG9 `feat/stage4-groups`: create, join, members and changes** (wave 3)
- Needs: TG5, TG6, TG7.
- IDs: GRP-F-001 to 003, GRP-F-011, GRP-F-051, ONB-F-004, ACAD-F-002 (step 2), 9.12, GRP-501 to 508;
  clarifications b, e, j, l, p.
- Files: `/app/groups`, `/app/groups/join`, `/app/groups/[groupId]` with members, codes with "Copy"
  and "Share", and changes: the rep picks a day, taps a class and says what is different, or adds an
  extra one; the rep's tests and deadlines (D3); the group's step in onboarding, as a chunk of its
  own for the budget, and in the semester move; "Start Semester II for
  this group".
- Proof: the semester row of the table above; a code pasted with spaces or in small letters; the only
  rep who leaves; the four states of 9.12; axe; the keyboard.

**TG10 `feat/stage4-timetable`: the group's timetable** (wave 3)
- Needs: TG5, TG7.
- IDs: GRP-F-010, GRP-F-020, TT-F-002, TT-401; D2; clarifications g, h, l.
- Files: `features/timetable/`: the week and its sheet take the programme's courses and the group's
  functions, for the group's page; one's own week shows the group's classes, marked as such; the
  switch "Follow my class group's timetable"; "Use my class group's timetable" and "Start from my
  timetable".
- Proof: the two timetable rows of the table above.

**TG11 `feat/stage4-days`: the group's changes wherever a day shows** (wave 3)
- Needs: TG5, TG6, TG7, and Stage 3's calendar link on `main`.
- IDs: GRP-F-011, GRP-F-031, CAL-F-001, CAL-F-010, HOME-F-002, ATT-F-020, PERF-N-004; D3;
  clarifications i, k, m.
- Files: Classes and Swipe with the label and the prompt, which marks through the same `day.mark` as
  every button, with its Undo; the agenda's labels and the group's events; "Next class" and "Exams";
  the calendar link's file.
- Proof: the two day rows of the table above; 8.6's acceptance case; rule 0.4.8: no test finds a mark
  that nobody tapped; Stage 2's and Stage 3's journeys unchanged for a student without a group.

**TG12 `feat/stage4-posts`: announcements, reporting and the teacher's view** (wave 3)
- Needs: TG5, TG6, TG7.
- IDs: GRP-F-030, GRP-F-040, GRP-P-001, SEC-S-009, PRV-P-009, 9.11, 9.12; clarifications q, u.
- Files: in the group's page the announcements (pinned first, "edited", links as text with safe
  addresses, "Hidden by a moderator: {reason}" for the author), "Report", and the teacher's view;
  Settings › Privacy with the one switch, which says who sees what.
- Proof: the teacher's row of the table above; a post full of markup and odd links shows as text.

**TG13 `feat/stage4-console-reports`: reports in the console** (wave 3)
- Needs: TG6, TG8.
- IDs: CON-F-002, CON-F-004, CON-951, PERF-N-009; section 7 (an admin promotes and removes members);
  clarifications e, u.
- Files: `/console/reports`: the open reports with what was reported, "Hide" with a reason, "Dismiss",
  and "Suspend" with TG8's own form; on a person's page their groups, where an admin can make them
  class rep or remove them.
- Proof: the report row of the table above; a second moderator who is late learns it is settled.

**TG14 `test/stage4-journeys`: the journeys through all of it** (wave 4)
- IDs: 14.2 (journeys 6 and 14, the moderator's part), SEC-S-005, SEC-S-006, 4.8; clarification z.
- Files: `e2e/journey-group.spec.ts` (two browsers: create, join, cancel, the prompt, the mark, revoke)
  and `e2e/journey-moderation.spec.ts` (post, report, the second factor, hide, the audit log); a rep, a
  student, an author and a moderator for each browser among the test users, the moderator's role on the
  local stack only.
- Proof: both green in all four browsers, with the whole set of Stages 1 to 3.

**TG15 `feat/stage4-landing`: groups on the landing page, and the help** (wave 4)
- IDs: 10.1, PUB-N-*, PERF-N-003, PERF-N-006.
- Files: the section on groups gets its picture and loses "Arrives in a later update"; the help's
  answers on groups, teachers (D4) and marking by itself.
- Proof: Lighthouse on `/` at 95 or more; no text left that calls this stage's features "later".

**TG16 `docs/stage4-close`: evidence and the Owner's test**
- Files: `stage-04-evidence.md`; every Stage 4 ID in `docs/traceability.md`; the threat model (codes
  guessed, a rep's abuse, a teacher who learns who is behind a number, a stolen staff session, changes
  to the audit log) and its review-log line; `docs/architecture.md`; the version PR for 0.4.0; pull
  request 15 closed, with a note where each part went.
- The Owner's test on staging, about 25 minutes, with three accounts (your Gmail address with `+rep`,
  `+student` and `+teacher` before the `@` counts as three):
  1. as the rep, on a laptop: create a group, "Start from my timetable", cancel a class of today, give
     one of tomorrow another room, add a class test, post an announcement;
  2. as the student, on a phone: join with the code; see the cancelled class in Classes and mark it as
     no class; see tomorrow's room, and the test on Home; report the announcement;
  3. as yourself, in the console: verify the teacher, hide the announcement, see both in the audit log;
  4. as the teacher: join with the teacher code and see "Not enough students are sharing yet".
- On "accepted": release 0.4.0 (15.7), then the first staff account on the real site.

---

## Owner steps

| When | Step |
|---|---|
| Now | Approve this plan, or say what to change |
| Before any of it merges | Stage 2's test, the backups and release 0.2.0, then Stage 3's test and release 0.3.0 |
| Once TG8 is on staging | Your staff account there: Claude opens Supabase with the statement filled in (`docs/runbooks/bootstrap-super-admin.md`), you check it and press Run, then scan a QR code with an authenticator app |
| After TG16 | The test above |
| After release 0.4.0 | The same staff step for the real site |

## Exit gates and where they're proven

| Gate (18) | Proven in |
|---|---|
| E2E journeys 6 and 14 (moderator part) pass | TG14 |
| pgTAP for every group policy and RPC passes | TG3, TG4, TG6 |
| UAT with 3 test accounts (rep, student, teacher) passes | The Owner's test in TG16 |

## Risks

- **It is the first time students see each other's data.** A mistake in one access rule shows to a
  class. So every table and function is asked by every kind of person in two layers, pgTAP and the
  integration set, and `access.test.ts` fails on a table that it doesn't know.
- **A rep can mislead a class.** A false "Cancelled" costs an attendance. The label names the rep as
  its source, nothing is marked without a tap, a change can be reported, and the rep suspended.
- **Numbers can point at people.** A teacher who knows four of five sharers can guess at the fifth, and
  one who looks before and after someone starts sharing sees which bucket grew. The spec accepts five
  and asks for the count and the buckets; whole percents and no count below five are what this plan
  adds. The threat model records the rest.
- **Codes travel.** Whoever gets a code can join. The rep sees every member and removes strangers, who
  can't come back. Guessing one takes 32 characters to the power of 8; the database function can be
  called past the form's limits, which the threat model records.
- **Losing the phone locks a super admin out.** Supabase has no recovery codes. The runbook asks for a
  second authenticator, and says how to remove a lost one in the dashboard.
- **Stage 3 still moves.** Its parts merge one by one while Stage 4 is built on them together. Each
  branch moves to `main` once Stage 3 is in, and its checks run again there.
- **Budgets.** `/sign-up` is at 149.7 of 150 KB and Home at 205.2 of 220. The group's pages, the form
  in onboarding and the console load on their own; if a page still goes over, I stop and ask with the
  report (0.5).

## Verification

- Every PR: the 15.5 gates pass locally, then in CI, the integration set included; the reviewer pass
  is clean.
- End of stage: the same full run as Stage 3's on a fresh clone
  ([stage-03-plan.md](stage-03-plan.md#verification)), a green Release dry run, and the Owner's test on
  a real phone.
