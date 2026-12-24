# ADR-0018: Every user-facing error carries a stable code

- Status: Accepted
- Date: 2026-12-10

## Context

Students will report problems in feedback, chat groups and screenshots. A vague "Something went
wrong" can't be searched, explained or traced. Error messages must also never leak internals,
such as stack traces (rule 0.4.7), and must say what the student can do next (spec 17).

## Decision

- Every user-facing error has a code in the form `AREA-NNN` (for example `AUTH-105`,
  `SYNC-204`, `GRD-701`), listed in the section 17 table and in `docs/error-codes.md`.
- Each code has a message in `apps/web/messages/en.json` under `errors.<CODE>`, and a static help
  page `/help/errors/<CODE>`, generated from the same list, explaining what happened and what to
  do (4.3).
- The UI shows "{message} ({CODE})".
- Any error without a code becomes `SYS-900`: reported to Sentry, with the generic message (0.6).
- A form's own check is not such an error: "Give the subject a name." has no code, since nothing
  was sent or saved yet and its words say what to put right (added 24 Dec 2026, Stage 2 TG9).
- Adding a code means a row in section 17 and `docs/error-codes.md`, a message and a help page
  entry. Codes are never reused or renamed.

## Consequences

- A screenshot or a typed code points straight to the cause and to its help page.
- Codes are stable across releases, so help pages, support answers and logs stay valid.
- Tests can assert codes rather than message wording, so copy can change without breaking them.
- Each new error case costs a code, a message and a help entry, which is a small, deliberate
  overhead.
- Sentry gets the code, never personal data (rule 0.4.10, SEC-S-020).

## Alternatives considered

- Messages only, no codes: impossible to search or to link from support answers.
- HTTP status codes or raw exception names: not meaningful to students, and they can leak
  internals.
