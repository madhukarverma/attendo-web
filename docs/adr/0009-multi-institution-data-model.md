# ADR-0009: Multi-institution data model from the start; launch with NIT Trichy only

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo launches for one batch, NIT Trichy MCA 2026-29 (spec 1.2), but is meant for students of
any college later. Colleges differ in attendance minimums, weekend days, time zones, grading
schemes, terms and calendars. Retrofitting an institution key onto every table after launch would
mean rewriting migrations, RLS policies and queries while real users depend on them.

## Decision

- Every academic row traces back to one `institutions` row, and every profile has an
  `institution_id` (ACAD-F-001, 6.2).
- Institution-specific rules come from data, never code: name, weekend days, attendance minimum
  (`min_attendance_percent`, ADR-0016), time zone and grading scheme (ADR-0017). No code, query
  or string may assume NIT Trichy.
- RLS shows students only the published rows of their own institution (6.7).
- New semesters, batches and programmes are added by a maintainer as data, with no code change
  (1.2). Pack publishes are audited in `pack_versions`.
- Launch has one institution, NIT Trichy, seeded from `seed/` (6.9). Opening sign-ups to other
  colleges is the feature flag `multi_institution`, off at launch (Stage 11).
- A test seeds a second, hidden institution and checks that no data crosses between the two
  (ACAD-F-001).

## Consequences

- Adding a college later is a data and flag change, not a schema migration.
- Every query and policy carries an institution scope, which is a little more SQL and a few more
  indexes (6.8).
- Hard-coding "75%" or "NIT Trichy" anywhere is a bug, which the isolation test and review catch.
- Some screens show choices (institution, programme) that have only one option at launch.

## Alternatives considered

- Single-institution schema, migrated later: simpler now, but the migration would touch every
  table and policy with live users.
- One database per institution: isolation for free, but more free projects than Supabase allows
  (ADR-0002) and no shared features across colleges.
