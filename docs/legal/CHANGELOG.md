# Changes to the terms and privacy policy

`/terms` and `/privacy` show `terms.md` and `privacy.md` from this folder (spec 10.1). One version
covers both. Its name is the date of the change, newest first: the first heading below is the
`TERMS_VERSION` in `apps/web/src/lib/legal.ts`, which every sign-up records in
`profiles.terms_version` (AUTH-F-002, PRV-P-002). A test fails when the two differ, so a change to
either document comes with a new heading here and the same date in `legal.ts`.

When a change alters what Attendo collects or how it uses it, students are told in Attendo before
it applies (both documents promise this).

## 2026-12-17

- First version of the privacy policy and the terms of use, for the Owner's review before release
  0.1.0 (Stage 1 decision D8). The grievance contact's email address is still to be added.
