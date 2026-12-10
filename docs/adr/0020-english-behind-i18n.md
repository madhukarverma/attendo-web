# ADR-0020: English only at launch, behind an i18n layer (next-intl)

- Status: Accepted
- Date: 2026-12-10

## Context

The launch audience studies in English, so one language is enough (spec 1.2, 1.3). Other
languages may come with other colleges later. Strings scattered through components are hard to
review for the content rules (sentence case, British spelling, no em dashes; 0.6, 9.10) and almost
impossible to translate later. Numbers and dates must follow Indian conventions.

## Decision

- English (`en-IN`) is the only language at launch. Other languages are out of scope (1.3).
- Every user-facing string goes through `next-intl` (4), with all strings in
  `apps/web/messages/en.json`, keyed by feature (for example `attendance.mark.present`, 4.7).
- Sentences use ICU messages with placeholders and plural rules, never string concatenation.
- Numbers, dates and percentages are formatted with `Intl` in locale `en-IN`; lists of numbers
  use tabular figures (9.3).
- Error messages live in the same file under `errors.<CODE>` (ADR-0018).

## Consequences

- All copy is in one file, so content rules and banned characters can be checked in one place.
- Adding a language later means a new messages file and locale handling, not a rewrite.
- Each string costs a key and a lookup, a small overhead in code and review.
- Plural and placeholder rules are handled by ICU, so "1 class" and "2 classes" are right
  without custom code.

## Alternatives considered

- Hard-coded English strings: faster to write now, but costly to translate and harder to review.
- `react-intl` or `i18next`: capable, but `next-intl` fits the App Router and server components,
  and it's the library in 3.3.
