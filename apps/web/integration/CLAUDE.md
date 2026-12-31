# apps/web/integration

Vitest tests of the app's real parts together on the local Supabase stack, without a browser
(ADR-0038): what a unit test fakes and Playwright is too slow for, such as several devices of one
student syncing at the same moment. The `web` job runs them on every PR, before the build.

Run: `pnpm --filter @attendo/web test:integration`, with a file name for one file. They need the
stack that the smoke set needs (`../CLAUDE.md`, Commands) and its `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` in the environment, but no build and no test users. They refuse any
other project than the local stack, since they make accounts.

- Real: Postgres with every migration and the seed, row level security, PostgREST, Supabase Auth
  and its mails (Mailpit); the server actions, the auth callback and the proxy; the sync engine, its
  outbox and Dexie (on `fake-indexeddb`).
- Stand-ins (`setup.ts`): Next.js's request context (`next/headers`), Turnstile, the leaked-password
  check and Upstash's limits. In jsdom files also: no `BroadcastChannel`, or the server's Supabase
  clients in this process would share the page's session (`page.ts`), and what the shell gives the
  sign-out by hand, since there is no screen.

| File                                     | What's inside                                                                                                                                                                                                  | Open it when                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `browser.ts`                             | `Browser`: cookies, `send` a form to a server action, `open` a page through the proxy, `follow` a mailed link, `anHourLater` for an expired token                                                              | A test needs a session                                                 |
| `student.ts`                             | `newStudent` (confirmed, before onboarding), `onboardedStudent('DSA', 'DBMS')` with a device and subjects, `signUp`, `signIn`, `signedIn`                                                                      | A test needs a student                                                 |
| `device.ts`                              | `openDevice(student, clock)`: one more device with its own database, engine and session, whose `network` a test can cut (`offline`) or make lose answers (`answerLost`); `syncAll`, which fails when something was left behind; the row builders `subject`, `mark`, `slot` and `event`; by default its clock never says the same time twice, so of two changes one is the later | A test syncs                                                           |
| `page.ts`                                | `PageBrowser`, for jsdom files: a document with the browser's cookies; `load` gives what the screens call to save, follow and sync, some of their hooks, `show`, a screen that writes down all it says, and `open`, a route's own screen with sync and toasts around it, to use with Testing Library; `studentWithPage()`, a student with a page and one subject, or those named; `keptShared`, the shared data that it has kept; `comeBack`, to a page once the other device has synced | A test saves as a page does                                            |
| `database.ts`                            | `asOwner(sql, values)`: psql in the database's container, for what no student can do or see, such as a suspension. Values go in as `:'name'`, never into the text (SEC-S-008)                                  | Nothing in the app can set it up                                       |
| `setup.ts`, `stack.ts` | The stand-ins; and, once before all tests, the refusal of other projects and the wait until a new stack sends the app's own mails (about 10 seconds) | A new outside service, "The local stack ..." errors |
| `sessions.test.ts`, `onboarding.test.ts` | Accounts and sessions (8.1); onboarding and a change of semester (8.2, 8.12)                                                                                                                                   | Auth, onboarding or their database functions change                    |
| `sync-rules.test.ts`                     | The same changes to the real server and to `FakeSyncServer`, which must answer alike; values at the limits of their columns                                                                                    | `sync_push`, `sync_pull` or a synced table changes: add its cases here |
| `devices.test.ts`                        | Devices at the same moment, a lost answer, a wrong clock, a day of changes made offline, what the server refuses, an open tab of release 0.2.0 beside this version                                                                                                                       | The engine, `sync_push` or `sync_pull` changes                         |
| `semester-move.test.ts` | The move to the next semester from a page (ACAD-F-002): both terms' subjects and the marks on the server, a lost answer, no connection, and the student's other device afterwards | `../src/features/academics/semester-move-store.ts`, `useAskAgain`, `set_academic_context` or archiving changes |
| `student-days.test.ts` | The timetable, the student's own events and the college's calendar together, from the server to the hooks that Classes, Home, the timetable and the calendar read: a new device, one just updated and then offline, Semester I's 68 class days, a semester's own events; and Classes' day by them: a timetable made on another device, the fold, a holiday, a Saturday, an archived subject | `../src/features/timetable/`, `../src/features/calendar/`, `../src/features/attendance/hooks/use-classes.ts` or the college's calendar changes |
| `home.test.ts` | Which cards Home has (HOME-F-002), from "Edit Home" on one device to the first paint of the student's others: a new device, another student on the same browser, a database that is gone, quick changes without a connection; a theme picked on a new device (SET-F-010); and what the open page says of its day while the other device changes a class, an exam and a holiday | `../src/lib/appearance/home-layout.ts`, the pre-paint script, `user_preferences` or a card of Home's changes |
| `timetable-screen.test.ts` | The timetable's page with the student's other device beside it (8.5): what is typed in, changed, deleted and brought back, also without a connection; a sheet that is open, and the focus, while that device changes the same week | `../src/features/timetable/components/`, `../src/features/timetable/hooks/` or `../src/lib/form-sheet/` changes |
| `calendar-screen.test.ts` | The calendar's page with the student's other device beside it (8.5): an event added offline, moved, deleted and brought back, one deleted there while its form is open here, classes called off by an own holiday, and Semester II's month | `../src/features/calendar/components/`, `../src/features/calendar/hooks/` or `../src/lib/form-sheet/` changes |
| `page.test.ts`                           | Saving, syncing and signing out from a page, two students on one browser (4.4.9)                                                                                                                               | `../src/lib/sync/`, a store or the shared data changes                 |
| `access.test.ts`                         | Every table and view through the REST API, as a visitor and as another student (SEC-S-003)                                                                                                                     | A new table or view fails there until it is listed, a student's with a row                |

## Rules

- Each test makes its own students (about 0.3 seconds each), so tests share nothing, run side by
  side and run again on the same stack. Never add an active college or a published term: every
  other test, and the smoke set after them, would see it. Take away what `asOwner` adds to shared
  tables.
- Nothing here waits a fixed time for something to happen: `expect.poll` does. The one `wait` is for
  Supabase's own pause between two mails.
- What a rule does with its inputs belongs in a unit test beside it, and what needs layout, a real
  browser or only one device's clicks in `../e2e/`. A screen is opened here for what happens to it
  when something changes elsewhere.
- Test names carry the IDs they prove (`docs/traceability.md`). The check doesn't read the titles of
  `test.each` and `describe.each`: keep IDs out of those.
