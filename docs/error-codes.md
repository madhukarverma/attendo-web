# Error codes

The codes in use (spec 17). The UI shows "{message} ({CODE})". Each code has its message in
`apps/web/messages/en.json` (`errors.<CODE>`), what happened and what to do
(`publicSite.helpError.codes.<CODE>`) and a page at `/help/errors/<CODE>`, built from those
strings; "Report this problem" beside an error opens that page. `src/lib/errors.test.ts` in
apps/web keeps this table, the messages and the help texts the same set of codes. Spec 17 lists the
codes later stages add (GRP, NTF, GRD, FRN, DATA, FDB, CON).

| Code | Where it shows | Raised in (apps/web/src unless named) |
|---|---|---|
| AUTH-101 | Sign in | `features/auth/server/sign-in.ts` |
| AUTH-102 | Sign in (a new link is sent) | `features/auth/server/sign-in.ts` |
| AUTH-103 | Sign in (an email link used or too old), reset password | `features/auth/server/callback.ts`, `features/auth/server/password.ts` |
| AUTH-104 | Sign up, reset password (the rules or a known breach) | `features/auth/schemas.ts`, `features/auth/server/password.ts`, `features/auth/server/sign-up.ts` |
| AUTH-105 | Sign in (5 in 10 minutes) | `features/auth/server/sign-in.ts` |
| AUTH-106 | Sign in with Google, cancelled | `features/auth/server/callback.ts` |
| AUTH-107 | Sign in with Google, unavailable | `features/auth/server/callback.ts`, the sign-in and sign-up forms |
| AUTH-108 | Sign up, forgot password (Turnstile) | `features/auth/server/sign-up.ts`, `features/auth/server/password.ts` |
| AUTH-109 | Sign in (a suspended account) | `features/auth/server/sign-in.ts` |
| AUTH-110 | Sign up (the email has an account, made with Google or with a password), with the ways in | `features/auth/server/sign-up.ts` |
| ATT-301 | Classes, on the subject's card in List, above the stack in Swipe, and at its day on the subject's page (a day still to come) | `features/attendance/mark-store.ts`; `sync_push`, for a day later than tomorrow, which the student sees as SYNC-204 |
| ATT-302 | Classes, on the subject's card in List, above the stack in Swipe, and at its day on the subject's page (archived meanwhile) | `features/attendance/mark-store.ts` |
| TT-401 | Timetable, at the end of a class in its sheet (not after its start) | `packages/core/src/timetable/slots.ts`; `sync_push`, which the student sees as SYNC-204 |
| CAL-411 | Calendar, in an event's form, at its end date | `checkEvent` in `packages/core/src/calendar/events.ts`; the database refuses such a row too |
| SYS-429 | Any rate limit but sign-in's (`server/rate-limit.ts`), and on sign-up Supabase's own on the mails it sends | `features/auth/server/sign-up.ts`, `features/auth/server/password.ts`, `features/auth/server/verification.ts` |
| SYS-500 | Any server failure, a sign-up email that couldn't be sent among them; in place of a public page or a screen of the app that the server couldn't make | The auth, onboarding, settings and academics screens and actions, `lib/error-screen.tsx` |
| SYS-503 | Maintenance | Reserved: nothing raises it yet |
| SYS-900 | Anything unexpected: a form whose request failed, an onboarding step that couldn't load, the device database, a request no page would send, an internal job; in place of a public page or a screen of the app that failed in the browser | Each screen's catch-all (`reportError`), `lib/error-screen.tsx`, `features/auth/server/result.ts`, `server/internal/job.ts`; Sentry tags any uncaught error with it (`lib/sentry/options.ts`) |
| SYNC-201 | Onboarding's subjects step (the server out of reach) | `packages/sync/src/transport.ts` |
| SYNC-202 | The banner under the app's header, with "Sign in"; onboarding's subjects step (the session ended) | `packages/sync/src/transport.ts` |
| SYNC-203 | Onboarding's subjects step (a refused change, retried up to five times) | `packages/sync/src/push.ts`, `features/onboarding/subject-store.ts` |
| SYNC-204 | The sync chip and the banner under the app's header, with "Retry"; onboarding's subjects step, where Continue gives five more tries | `packages/sync/src/status.ts`, `apps/web/src/lib/sync/sync-provider.tsx`, `features/onboarding/subject-store.ts` |
| SYNC-205 | Sign-out with changes waiting | `packages/sync/src/sign-out.ts` |

## Adding a code

1. A row in spec 17 and here.
2. Its message in `apps/web/messages/en.json` (`errors.<CODE>`); `ERROR_CODES` reads them.
3. What happened and what to do (`publicSite.helpError.codes.<CODE>`); the page builds itself.
4. Codes are never reused or renamed.
