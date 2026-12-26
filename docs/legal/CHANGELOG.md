# Changes to the terms and privacy policy

`/terms` and `/privacy` show `terms.md` and `privacy.md` from this folder (spec 10.1). One version
covers both. Its name is the date of the change, newest first: the first heading below is the
`TERMS_VERSION` in `apps/web/src/lib/legal.ts`, which every sign-up records in
`profiles.terms_version` (AUTH-F-002, PRV-P-002). A test fails when the two differ, so a change to
either document comes with a new heading here and the same date in `legal.ts`.

When a change alters what Attendo collects or how it uses it, students are told in Attendo before
it applies (both documents promise this).

## 2026-12-26

- The privacy policy names one more cookie, `attendo-sign-up`: a random code that tells, when the
  link in the confirmation email is opened, whether it belongs to the last sign-up in that browser.
  Attendo collects nothing new about students.

## 2026-12-17

- First version of the privacy policy and the terms of use, for release 0.1.0 (Stage 1 decision
  D8), approved by the Owner as written. The grievance contact is the Attendo Gmail.
