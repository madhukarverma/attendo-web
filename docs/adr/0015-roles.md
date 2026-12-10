# ADR-0015: Roles: group roles for classes, platform roles for staff

- Status: Accepted
- Date: 2026-12-10

## Context

Two kinds of people act on shared data. Inside a class, a class representative posts timetable
changes and announcements, and a teacher may post announcements and see attendance aggregates.
Running the platform needs staff who moderate, maintain college packs, debug and administer. Most
users are students and must only ever see their own personal data (section 7).

## Decision

- **Group roles** (enum `group_role`: student, class_rep, teacher), the institution-level roles
  of spec 2, are held per class group in `class_group_members`. Every signed-in user is a
  student unless they hold the teacher role. A group has at most 3 class reps. Only teachers
  verified by an admin (`profiles.is_teacher_verified`) can use a teacher code.
- **Platform roles** (enum `platform_role`: super_admin, admin, moderator, maintainer,
  developer) are held in `platform_roles`; a user may hold several.
- Capabilities are exactly the matrix in section 7. No role, staff or not, can see another
  student's personal data. Teachers see class aggregates only with at least 5 students
  (GRP-P-001).
- Staff must enrol TOTP, and the console requires session level `aal2` (SEC-S-005, SEC-S-006).
- Roles are enforced by RLS and by checks at the top of each RPC and server action
  (4.6, SEC-S-004). The proxy's redirects are a convenience only.
- Platform roles are granted only through the console's grant RPC. The first super admin is
  inserted by the Owner with one SQL statement per project (runbook in Stage 4).

## Consequences

- Students' personal data stays private by construction, including from staff.
- Group powers are scoped to one group, so a class rep can't affect another class.
- Each capability in the matrix needs allow and deny tests for every role (pgTAP and E2E,
  15.6), which is a large but valuable test set.
- Changing a role or permission beyond section 7 needs the Owner's approval (0.5).
- Teacher verification is manual work for an admin.

## Alternatives considered

- A single role column on `profiles`: can't express per-group roles or several staff roles.
- A generic permissions table (role to permission rows): flexible, but harder to test and review
  than a fixed matrix for eight roles.
- Letting admins see personal data for support: rejected for privacy (section 7, the last row
  of the matrix).
