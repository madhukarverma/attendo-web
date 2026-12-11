# ADR-0016: Attendance minimum 75% per subject, configurable; no leave or on-duty types

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo's core promise is that a student always knows, in plain numbers, how many classes of each
subject they can still miss, or must attend, to stay at or above the minimum (spec 1.1). NIT
Trichy requires 75% per subject. Other colleges use other minimums (ADR-0009), and a student may
want a stricter personal target for one subject. Colleges also grant medical leave or on-duty
exemptions, but their rules differ and are decided by the college, not by the student.

## Decision

- The minimum comes from data: `institutions.min_attendance_percent` (default 75 for NIT Trichy),
  copied as the default `targetPercent` of each subject, which the student can change
  (`subjects.target_percent`, an integer from 1 to 100; 5.1, 6.2, 6.4).
- A mark's status is one of `present`, `absent` or `cancelled` (enum `mark_status`). A mark
  counts 1 or 2 sessions (double class); cancelled marks aren't held.
- There are no leave, medical or on-duty statuses.
- The formulas in 5.1 (percent, `classesCanSkip`, `classesNeeded`, course outlook) live in
  `packages/core` as pure functions, with the 5.1 test vectors as unit tests.
- Below the target, a percent is rounded down at its display precision, so it never shows as the
  target (5.1).
- Attendance is always the student's own action, never auto-marked (rule 0.4.8).

## Consequences

- The numbers match the college rule by default, and other colleges need only a data change.
- Three statuses keep marking to one tap and the formulas simple and testable.
- A student on approved leave or duty has no way to record it as excused. They mark the class as
  they see fit; Attendo is a personal tracker, not the official record (1.3), so the college's
  own decision still applies.
- A personal target lower than the college minimum is possible; the status colours and labels
  follow the subject's target.

## Alternatives considered

- Leave and on-duty types that count as present or reduce classes held: rules vary by college and
  by case, and would make the numbers disagree with the college's.
- One global 75%: wrong for other colleges and for students who want a higher target.
