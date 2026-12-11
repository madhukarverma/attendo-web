# ADR-0017: Grades include SGPA and CGPA from credits and grade points

- Status: Accepted
- Date: 2026-12-10

## Context

Students track internal assessment marks during a term and want to know their SGPA and CGPA once
results come out (spec 5.6). NIT Trichy grades relatively: letters depend on the whole class, so
a student's percent can't predict their letter. Other colleges grade on absolute bands
(ADR-0009). Course credits come from the college pack (`seed/`, 6.2).

## Decision

- Assessments (`{ title, scored, maxMarks, assessedOn?, weightPercent? }`) give a subject percent:
  unweighted as Σ scored / Σ maxMarks, or weighted when every assessment has a weight. Mixed
  weights show `GRD-701`.
- The grading scheme comes from the institution (`grading_schemes`, mode `relative` or
  `absolute`). In relative mode (NIT Trichy) no expected letter is ever shown, with a note why. In
  absolute mode the expected letter is labelled "Expected (guide)".
- The student enters each final letter; grade points come from the scheme (NIT Trichy: S 10,
  A 9, B 8, C 7, D 6, E 5, F 0).
- SGPA = Σ(credits × grade points) / Σ credits over a term's results. CGPA is the same sum over
  all terms. Courses without credits are excluded and listed ("Credits missing for: ...").
- Both show to 2 decimals, rounded half-up; inputs keep full precision.
- A "What if" panel computes SGPA from hoped-for letters, which aren't saved (GRD-F-002).
- The formulas live in `packages/core`, with the 5.6 test vectors (including the MCA Semester I
  example, 196 / 21 = 9.33) as unit tests.

## Consequences

- Students get exact SGPA and CGPA from official letters, with the college's own grade points.
- In relative mode, Attendo never shows a guess that could be read as a prediction, which is
  honest but less exciting.
- Credits must be correct in the college pack; missing credits are shown, not silently treated as
  zero.
- What-if results are clearly separate from real ones, so they can't be mistaken for results.

## Alternatives considered

- Percent only, no SGPA or CGPA: leaves out what students most want after results.
- Predicting letters from percent for NIT Trichy: misleading under relative grading.
- Hard-coding NIT Trichy's grade points: breaks for other colleges (ADR-0009).
