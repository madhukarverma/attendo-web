# Status

The handoff note between sessions. Each session starts from its summary (CLAUDE.md, "Every
session"); update it at the end of every task group: tick the box, then rewrite "Next action" and
"Open issues". Never put secret values here.

Last updated: 1 Jan 2027

## Stages

| Stage | Name | State |
|---|---|---|
| 0 | Foundations | Awaiting the Owner's UAT: TG1 to TG19 merged; the drill, the LSP step and UAT are yours |
| 1 | Identity, onboarding, college pack, public landing | Accepted 23 Dec 2026: TG1 to TG16 merged, live since the same day (0.1.0, then 0.1.1 on 24 Dec) |
| 2 | Attendance core | In progress: TG1 to TG14 merged, all on staging; waits for your test there, then release 0.2.0 |
| 3 | Timetable and calendar | In progress: plan approved 31 Dec 2026; all of it is built, and merges once 0.2.0 is released |
| 4 | Class groups, roles, moderation | Not started |
| 5 | Notifications | Not started |
| 6 | Tasks, focus, syllabus | Not started |
| 7 | Statistics, grades, insights, reports | Not started |
| 8 | Friends, data rights, feedback | Not started |
| 9 | Full console, personalisation | Not started |
| 10 | Hardening and launch | Not started |

## Stage 0 task groups

The plan is in [stage-00-plan.md](stage-00-plan.md). There's one PR per task group.

- [x] TG1 `docs/stage0-plan`: save the plan and status
- [x] TG2 `chore/stage0-monorepo`: monorepo, toolchain, first CI
- [x] TG3 `chore/stage0-claude-hooks`: hooks, permissions, quiet output, map check
- [x] TG4 `chore/stage0-claude-agents`: rules, reviewer, skills
- [x] TG5 `docs/stage0-adrs`: ADRs 0001 to 0023
- [x] TG6 `feat/stage0-core`: Clock and IDs
- [x] TG7 `feat/stage0-ui-tokens`: tokens and contrast
- [x] TG8 `feat/stage0-ui-motion`: motion registry and Storybook
- [x] TG9 `feat/stage0-db`: Supabase base schema
- [x] TG10 `feat/stage0-web-skeleton`: Next.js app and placeholder routes
- [x] TG11 `feat/stage0-web-security`: env validation, headers, proxy
- [x] TG12 `feat/stage0-web-routes`: health, internal guards, logger, errors
- [x] TG13 `ci/stage0-gates`: remaining required gates
- [x] TG14 `feat/stage0-services`: Vercel, Sentry, preview checks (the run on a real preview
  and the build-log review wait on the Owner's Vercel steps; TG19 records them)
- [x] TG15 `ci/stage0-nightly`: nightly runs, Dependabot, final protection (protection turned on
  12 Dec 2026 in the Owner's browser)
- [x] TG16 `ops/stage0-backup`: keep-alive, backup, restore drill (keep-alive green on its PR;
  still pending: the first backup run, its artifact visible only to the Owner, and the drill, which
  wait on the Owner's age key and `attendo-backups`; TG19 records them)
- [x] TG17 `docs/stage0-docs`: CLAUDE.md, README, CONTRIBUTING, architecture, traceability
  (`pnpm check:traceability` in CI; CLAUDE.md held under 100 lines by `pnpm check:map`)
- [x] TG18 `docs/stage0-security`: threat model v1 and runbooks (`docs/security/threat-model.md`;
  `docs/runbooks/{incident,data-breach,rotate-secrets,free-tier,supabase-paused}.md`)
- [ ] TG19 `docs/stage0-close`: evidence, LSP, UAT (the evidence is recorded: exit gates, CI
  links, pgTAP and contrast output, the header check and a securityheaders.com scan, a preview
  screenshot, the build-log review; still open: the drill timings, the LSP step and UAT, all
  yours)

## Stage 1 task groups

The plan is in [stage-01-plan.md](stage-01-plan.md). It was written on 10 Dec 2026 while Stage 0
was open; on 12 Dec 2026 you asked to keep building, so Stage 1 started before your Stage 0
acceptance. TG1 and TG2 arrive together in one PR; each later task group gets its own.

- [x] TG1 `docs/stage1-plan`: save the plan and status
- [x] TG2 `feat/stage1-core-rules`: onboarding, short-name, password and display-name rules
- [x] TG3 `feat/stage1-seed`: seed SQL from the CSVs (you chose two marked Semgrep exceptions on
  12 Dec 2026; landed after TG4 with the seed steps TG4 left out; the D5 cleanup is deferred)
- [x] TG4 `feat/stage1-academics-db`: college pack tables, RLS and the profile links
- [x] TG5 `feat/stage1-sync-db`: synced tables and the sync RPCs
- [x] TG6 `feat/stage1-sync-engine`: the offline engine for subjects and preferences
- [x] TG7 `feat/stage1-auth-server`: sign-up, sign-in and recovery on the server
- [x] TG8 `feat/stage1-auth-screens`: the auth pages and `/welcome`
- [x] TG9 `feat/stage1-ui-kit`: the components Stage 1 uses (built before TG8, which needs them)
- [x] TG10 `feat/stage1-app-shell`: the app shell and placeholder tabs
- [x] TG11 `feat/stage1-onboarding`: the four onboarding steps
- [x] TG12 `feat/stage1-settings`: appearance, academics and account
- [x] TG13 `feat/stage1-public-site`: landing, public pages and the SEO set
- [x] TG14 `docs/stage1-legal`: privacy policy and terms templates
- [x] TG15 `ci/stage1-release`: journeys, Lighthouse and the Release workflow
- [x] TG16 `docs/stage1-close`: evidence, traceability, threat model, release 0.1.0 (live since
  23 Dec 2026)

## Stage 2 task groups

The plan is in [stage-02-plan.md](stage-02-plan.md), approved by the Owner on 24 Dec 2026.

- [x] TG1 `docs/stage2-plan`: save the plan
- [x] TG2 `feat/stage2-core-attendance`: the 5.1 rules, marking, undo and the college's dates
- [x] TG3 `feat/stage2-marks-db`: the marks table and the sync functions
- [x] TG4 `feat/stage2-marks-sync`: marks in the offline engine
- [x] TG5 `feat/stage2-device-data`: what every screen reads and writes on the device
- [x] TG6 `feat/stage2-ui-kit`: moving mascots and the components still missing
- [x] TG7 `feat/stage2-classes`: Classes, list mode
- [x] TG8 `feat/stage2-swipe`: swipe mode
- [x] TG9 `feat/stage2-subject-page`: a page per subject, and adding subjects
- [x] TG10 `feat/stage2-home`: Home and the avatar menu
- [x] TG11 `feat/stage2-pwa`: the service worker, offline pages and install
- [x] TG12 `test/stage2-offline`: journey 4 on every engine, and the speed checks
- [x] TG13 `feat/stage2-landing`: real screenshots on the landing page
- [x] TG14 `docs/stage2-close`: evidence, version 0.2.0 and the Owner's test (the steps of the test:
  [stage-02-evidence.md](stage-02-evidence.md))

## Stage 3 task groups

The plan is in [stage-03-plan.md](stage-03-plan.md), approved by the Owner on 31 Dec 2026. All of it
is built, reviewed and tested together. It waits for 0.2.0, then goes in one part at a time: #126,
#124, #127, #125; once 0.2.1 is out (D1) #131, #135, #136, #134, #133, the calendar link, #138,
#137, the close. What to settle where two of them meet, and the two parts that aren't pushed yet
(TG11 and TG14, as git bundles), are in the Claude project's files, under `build/`.

- [x] TG1 `docs/stage3-plan`: save the plan
- [ ] TG2 `feat/stage3-semester-move`: moving to the next semester (#126, goes out as 0.2.1)
- [ ] TG3 `feat/stage3-core`: the rules of 5.4 and 5.5 (#124)
- [ ] TG4 `feat/stage3-db`: the tables and the feed's function (#127)
- [ ] TG5 `feat/stage3-ui-kit`: the components still missing (#125)
- [ ] TG6 `feat/stage3-device-data`: what the screens read and write (#131)
- [ ] TG7 `feat/stage3-timetable`: the weekly timetable (#134)
- [ ] TG8 `feat/stage3-calendar`: the month and one's own events (#133)
- [ ] TG9 `feat/stage3-classes`: Classes follows the day (#135)
- [ ] TG10 `feat/stage3-home`: "Next class", "Exams" and choosing cards (#136)
- [ ] TG11 `feat/stage3-feed`: the calendar link (in `build/tg11/`: it is pushed once
  `ICAL_TOKEN_PEPPER` is set, under "Owner steps")
- [ ] TG12 `test/stage3-journeys`: the journeys through all of it (#138)
- [ ] TG13 `feat/stage3-landing`: the timetable on the landing page (#137)
- [ ] TG14 `docs/stage3-close`: evidence and the Owner's test (in `build/tg14/`: it is built
  on the calendar link, so it waits with it)

## Next action

The Owner's test of Stage 2 on staging, about 20 minutes on a phone and a laptop
([stage-02-evidence.md](stage-02-evidence.md), "UAT and release"). Then the backups (under "Owner
steps"), since production has students' data, and release 0.2.0 on the Owner's word (15.7): its
version and the week's library updates are on `main`. Stage 3 is built too, and none of its code
merges before 0.2.0 is released. Then the move to Semester II comes first, as 0.2.1 after a test of
five minutes, and the others follow one at a time. Stage 4's plan
([#139](https://github.com/madhukarverma/attendo-web/pull/139)) waits for the Owner's approval.

## How things work now

What earlier task groups left in place, newest first; read it before changing any of it.

Since Stage 2 TG14 the front page and the help say what isn't there yet: a chip, "Arrives in a later
update", on the sections about groups, the timetable, tasks and grades
(`publicSite.home.features.later`), and the same words in four answers of the help (marking by
itself, what a class group is, what teachers see, notifications). The stage that brings one of them
changes its answer, and gives its section the picture that takes the chip away (`landing.tsx`). What
each stage was tested with is in its evidence file; Stage 2's is
[stage-02-evidence.md](stage-02-evidence.md).

Since Stage 2 TG13 the landing page shows the app itself: Classes in the hero, a piece of a screen
for each of the three steps, and Classes without a connection. `pnpm --filter @attendo/web
landing:pictures` takes the pictures in both themes from the app on the local stack, with a seeded
student's made-up marks, compresses them with `sharp` and writes them to
`apps/web/src/features/public-site/pictures/` (`e2e/landing-pictures.spec.ts`: a Playwright file,
since it takes the journeys' steps). Nobody runs it for you: run it when a screen on them looks
different, and read their descriptions in en.json. A picture follows the device's theme, as the
public pages do, and shows a blurred copy of itself until it has loaded. The four sections about
later stages keep their mascots; each of those stages ends with its own picture. The service worker
leaves the pictures out of its files (ADR-0036).

Since Stage 2 TG12 these no longer wait for minutes on a connection that is up but dead, as on weak
Wi-Fi, where the browser still counts as online. A pressed link opens from its kept copy after 3
seconds, and the next ones at once while the network stays silent (`src/sw/network.ts`, ADR-0036).
A request to Supabase from the browser has 30 seconds for each try (`lib/supabase/browser.ts`): sync
then notes SYNC-201 and tries again with its next run, and supabase-js asks up to three more times
for shared data. After that, and until something gets through, the chip says "Offline, changes saved
on this device" where changes wait. Signing out first asks whether the site answers, for 10 seconds
at most (`lib/site-answers.ts`): the device would else forget everything while the student stays
signed in. In tests, `connection.silence()` (`e2e/connection.ts`) makes such a connection to the
site. These still wait as long as the browser does: a page without a copy, the forms in Settings and
onboarding, and the server's part of signing out. That one on purpose: an answer that came after the
page had given up would end the session with the student's data back on the device.

Since Stage 2 TG12 the nightly Lighthouse job times later visits too, alone on its runner
(`e2e/speed.spec.ts`, `pnpm test:speed`). A seeded student marks a week, then Home and Classes must
show their numbers within a second of being opened, as the median of five visits with the CPU slowed
four times (PERF-N-005). After that Lighthouse opens both as that student, on a device that is new.
Home must score 90. Classes has no such score: its largest text is a subject's name, which waits for
the server on a new device, so it is held to what doesn't wait, how long its scripts block it and
that nothing moves (`lighthouserc.cjs`). GitHub's machines differ by up to a factor of two, and the
phone Lighthouse plays with them. Since 30 Dec 2026 it is slowed less on a slower machine
(`scripts/lighthouse-signed-in.mjs`), which takes most of the machine out of the result. Journey 4
marks on one device without a connection and finds the marks on another
(`e2e/journey-offline.spec.ts`); what it shares with `offline.spec.ts` is in `e2e/device.ts`.

Since Stage 2 TG11 the app opens without a connection (4.8, ADR-0036). `next build` makes a service
worker with the list of its own files (`serwist.config.ts`, in Next.js's hook after the compile: a
step after `next build` finds nothing on Vercel). A page of the app starts it once it is idle, in a
production build only. It answers nothing but the opening of pages (`src/sw/requests.ts`), and keeps
only pages whose HTML holds the student's ID and nothing else of theirs: a new page for that list
(`src/lib/pwa/kept-pages.ts`) must hold to that, and `e2e/offline.spec.ts` looks into every copy.

One copy answers all addresses of a page, so what a page of the app draws first may not depend on
its `?…`, or React refuses the copy: there, read those through `lib/use-address-param.ts`, not with
`useSearchParams` itself. The copies carry their student's mark, an empty cache; `forgetPages()`
deletes it and them at sign-out and before another student's page loads, and the worker keeps none
without it. A copy runs only with its own build's scripts: each build is a release of its own, and a
page that names a file the worker lacks is shown and not kept. A preview and a release are asked for
every file on the list (`scripts/check-service-worker.mjs`), since one that is missing would keep
the worker from installing. In Playwright the worker is blocked but in the tests that need it
(`serviceWorkers: 'allow'`): `page.route` sees nothing that it fetches, and in WebKit nothing of a
page that has one. Nor does `page.route` stop what a page sends while its test ends: a test that
keeps a shared student's changes from the server leaves the page first (`about:blank`).

A new release's worker waits, so that no open page loses its files. Each page under `/app` asks it
whether it is of that release (`lib/pwa/new-release.ts`): one that isn't says "A new version is
ready", in a toast that belongs to no screen (`showToast` in `lib/toasts.tsx`), and when the only
page open is, the worker takes over by itself. What pages and worker say to each other is in
`lib/pwa/messages.ts`. A toast that stays takes room at the bottom: what sticks there, and the end
of a page, adds `--ui-toast-room` to its distance. It waits while a later toast, a sheet or a menu
shows.
"Install app" is in the avatar's menu while the browser offers it (`lib/pwa/install.ts`), which
Playwright's browsers never do, so a test makes the offer up. While changes wait for a connection,
`lib/pwa/background-sync.ts` has Chrome and Edge wake the worker, which asks an open page to sync.
How to take a broken worker away is in `docs/runbooks/incident.md`.

Since Stage 2 TG10 the header has the avatar (8.3): a button with the first letter of the student's
name, once the device knows it, whose menu has the pages that the bottom bar has no room for, then
"Sign out" (`src/app/app/_components/app-header.tsx`). The bell stands beside it below 1024 px,
where there is no sidebar. The menu's file, 34 KB with Radix, comes with the first press
(`usePart`), or a moment earlier with the pointer or the focus, and the menu is open as it comes.
Whoever has gone on meanwhile, to another page or to something else on this one, isn't shown it.

Signing out (4.4.9) is one and the same for the whole page (`SignOutProvider` in `settings`),
whether Settings › Account asks for it or the menu. A second one would find the page closed, and
start sync again while the first still ends the session: the student's data would stay on the
device. What stands in the way (unsent changes, SYNC-205; no connection; an error) is
`SignOutNote`, in Settings' card or under the header. The device's part is
`settings/sign-out-store.ts`. The final push holds up no write, so a mark undone meanwhile is saved,
and brings the warning. The database goes in its turn among the page's writes, and never with more
unsent changes than the student has agreed to lose; from then on a save is refused (SYS-900). After
a sign-out that failed, sync starts again, and each screen that follows the device opens its
database anew, so the page goes on; but not on a page that another tab has signed out meanwhile
(`leavePage` in `own-session.ts`), which is loading /sign-in.

A pressed link answers at once, also while the server takes its time (PERF-N-004):
`lib/link-status.tsx` puts a spinner in the place of a link's icon (`LinkIcon`), or over the label
of one that looks like a button (`LinkLabel`). In the navigation the pressed item takes the capsule
from the current one, and its icon becomes a spinner after 400 ms. The menu is gone by the time its
page is on its way, so there the avatar has the spinner. A new link inside the app needs one too.

Since Stage 2 TG10 `/app` is Home (8.3): the greeting with the nickname, the date and the weekend's
line, the welcome card with the three mascots, and the attendance card. The server's page holds
nothing of the student's but their ID (D3). The header has the name and the college's clock from
`useStudent()`; the card (`AttendanceCard`, exported by `attendance`) has the term's marks from the
device through `useTermMarks`, as Classes does now, and its numbers from `overview.ts`. `HomeCards`
puts the cards in the order of `home_layout`: a feature's card is one more in the `cards` of
`src/app/app/page.tsx`, under its name in `HOME_CARDS` (`packages/db`).

What is largest on Home is there from the first paint and only changes its words (PERF-N-001): the
heading says "Hi" and the card "–%" where 9.12 would have grey blocks. Chrome counts a text for the
largest paint once, when it first shows. A percent in an element of its own, which on a new device
comes last, made Lighthouse's score there 72; now it is 92 on the same computer, where the empty
page before it had 93. So the `h1` and the percent stay the same elements while the data comes. With
the CPU slowed four times, the percent is there 0.9 seconds into a later visit (PERF-N-005) and 1.3
seconds into the first one on a new device, or 4.2 on slow 4G.

Since Stage 2 TG10 a new device shows what the student has at once (HOME-U-001): the first pull is
stored whole, with its last page, in one transaction; later ones page by page. `watchRow` and
`watchRows` tell a screen with each read whether a first pull had finished before it, so a list of
subjects isn't called empty while they are on their way. Subjects that are there are shown at once,
also on a device that 0.1.1 left with subjects and without marks: until its first pull ends, about a
second, once, it can say "No classes marked yet." A device whose database can't be opened now says
so (`followDevice`, `lib/sync/device-read.ts`): Dexie's `liveQuery` keeps that to itself.

Since 26 Dec 2026 `/sign-up` says when an email already has an account (AUTH-110, ADR-0037), and
`/verify-email` opens only when a mail was sent. Supabase Auth tells the server by a made-up user
without identities. Until an address is confirmed it keeps the password of its first sign-up and
drops later ones, so each sign-up carries a mark, which the browser remembers beside the time of the
last mail it asked for (`auth/server/sign-up-mark.ts`). A confirm link that may bring an older
password replaces it at once and goes to `/reset-password?confirmed=1`; a second sign-up learns from
a sign-in try whether its password is the account's (then nothing was dropped). A route handler that
spends something, as `/auth/callback` does, needs a `HEAD` of its own: Next.js runs `GET` for it.
The email fields of `/sign-in`, `/forgot-password` and "Resend email" start with the address this
tab last signed up with (`useEmail`). A press that comes before the bot check's token, or after a
try that spent it, waits for one (`useBotCheck`); AUTH-108 is for a failed check, or no answer in 10
seconds. The wait stays out of the form's transition, since React holds every navigation until one
ends.

Since Stage 2 TG9 "Add a subject" is one button with one sheet (`AddSubject`, exported by
`academics`), below the cards of Classes and in Settings › Academics, which has no form of its own
for a new subject any more. The sheet opens on the one form; "Add from my programme's courses" shows
the list in its place, and the form is only hidden meanwhile, so "Back" finds what was typed. Which
courses are listed is core's (`coursesToAdd`): the term has a course when a subject has its ID or
its code, archived ones too, so none is added twice. Ticked ones become subjects through
`courseDrafts`, each in the colour that the term uses least by then. While a term has no subjects,
Classes still leads to Settings, which can restore archived ones as well.

What the list needs is on the device: the college's shared data holds the programme's whole courses
for it (59, 3 KB gzipped, at most once a day). The sheet's own files come with its first opening, or
from the service worker without a connection. Every sheet with a
subject's form opens through `useFormSheet`: only once the term's subjects are read, so that no code
is taken twice, with a form of its own at each opening, and a save that ends late doesn't close the
next one. What was added is also written below the button, since its card may be out of sight.

On phones and tablets the page scrolls what gets the focus clear of the bottom bar (A11Y-N-001, WCAG
2.4.11): wherever the navigation is, `components.css` gives `<html>` the bar's room as its scroll
padding. A button that says something below itself asks for more with a scroll margin
(`scroll-mb-12` on "Add a subject").

`packages/ui` has `SheetFoot` for a sheet with a long list: the last part stays in sight, but on a
very low screen, as at 400% zoom, where it just comes last. It tells the sheet how tall it is, so
what gets the focus scrolls clear of it, also under a note (A11Y-N-001). A press on a row's label
focuses its box too, so a scroll padding larger than the foot makes the list jump under the finger.
It sticks inside a flex column, not inside a grid.

Since Stage 2 TG9 a subject's name grows from its card into its page's title, while the page fades
in like any other (MOT-U-010). Both show it through `growing-name.tsx`, which is React's
`<ViewTransition>`, so the browser's View Transitions API. A pair moves only when one goes and the
other comes in the same commit, before the new page has read the device. So Classes hands over what
it shows for as long as it is open (`handed-over.ts`), the page starts from its subject's part of
that, and its own read replaces it (`use-device-data.ts`, `known`). A `loading.tsx` or a Suspense
boundary between the two would end it.

React leaves the rest of the page out of such a transition, so it can be used meanwhile; only
another page waits for the end of the 200 ms. Any navigation that mounts a `<ViewTransition>` starts
the API, whatever its classes say, so None mode draws none. The way back is the plain fade: Classes
has read nothing yet when it opens.

Since Stage 2 TG9 a subject can be changed on its own page too (`SubjectActions`, exported by
`academics` with its words, `subjectsCopy()`). "Edit subject" opens the one form in the kit's sheet
(`subject-sheet.tsx`, a chunk of its own); "Archive" saves at once and becomes "Restore", the same
button, so the focus stays on it. Everything that changes subjects saves through one hook,
`use-subject-changes.ts`. The sheet keeps the subject it opened with, so what another device changes
meanwhile isn't taken for the student's own edit, and it closes when another device archives the
subject. An open sheet hides the page from screen readers, but for what is `aria-live`: there the
page says what was saved.

Since Stage 2 TG9 a subject's name on its card leads to its page, `/app/classes/[subjectId]`
(`attendance/components/subject.tsx`): the percentage with one decimal, the line, what can still be
missed (5.1), the numbers, and every marked day, newest first, 50 at a time. The page takes the
subject from the address in the browser (`use-subject.ts`), never from the server, so that one kept
copy of it can serve every subject offline (D3). It follows that subject by itself
(`watchSubjectMarks`), whatever its term and archived or not; `followMarks` in `mark-store.ts` is
what Classes and this page share.

A day of the history opens in its place, one at a time, to the buttons of the cards
(`mark-controls.tsx`). While it is open it stays, also once its mark is cleared, so it can be marked
again; closing it then takes it off the list, and the focus goes to the list's heading. A change
that couldn't be saved says so at its day. An archived subject's page is read-only (ATT-302). The
card's link and the page's way back carry the day that Classes showed (`day-address.ts`). With 100
days in the history a mark shows in 56 to 72 ms with the CPU slowed four times, in 104 to 120 with
six (PERF-N-004).

The theme (`packages/config/tailwind/theme.css`) takes away Tailwind's own spacing steps, and 0 had
gone with them: `min-w-0`, `inset-0` or `lg:pb-0` gave no CSS, and nothing said so. 0 is there now,
and `apps/web/src/app/globals.test.ts` fails on a class in the code that the app's CSS doesn't have.

Since Stage 2 TG9 a subject has one form (`academics/components/subject-form.tsx`), for a new one
and for an edited one: name, code, type, target, lecture hours and credits, and the colour once the
subject is there (a new one gets the colour its term uses least). Core's `checkSubject` checks what
was typed; each wrong field says why, without an error code, since nothing was sent. The form has no
title, no frame and no first focus of its own: Settings › Academics and the sheet give them, and why
a save failed (`problem`). An edit writes only what differs from the subject the form opened with,
so what another device changed meanwhile stays.

Since Stage 2 TG8 Classes has two views, List and Swipe, and the address keeps which
(`?mode=swipe`). Both mark through `day.mark` (`use-classes.ts`), which puts the change in the
visit's one history of 50, and takes it out again when nothing was saved. `day.undo` gives a
change's day back what it held, and shows that day; an undo that couldn't be saved is the next one
again, unless its subject is archived (ATT-302) or was changed on that day since (`returnUndo`).

In Swipe the card in front stays there until it is marked, whatever comes back before it in the
alphabet, and an undone one lies on top. The arrow keys and Ctrl+Z are the cards' wherever in `main`
the focus is. The strip of days, the date field and the view switch keep their own arrows, unless a
mouse or a finger put the focus there; the header, the navigation and toasts keep all their keys. A
held key acts once. Arrows with nothing to mark scroll the page, or do nothing in such a field.

Swipe's four mark buttons are off with `aria-disabled`, so the focus isn't lost with the last card.
The stack takes the height that its page leaves it, so the buttons are above the navigation from 320
by 568 pixels on (ATT-U-021): a page of the app can fill that height now (`grow`, `app-shell.tsx`),
and on a screen lower than 760 pixels a card shows its percentage smaller (`tall:`).

Swipe is a chunk of its own, because Motion comes with it. `usePart` (`lib/use-part.ts`) loads such
a part of a screen when it is first wanted, and can ask again for one that didn't arrive, which
`React.lazy` can't: for TG9's sheet and TG10's menu too.

Since Stage 2 TG8 `packages/ui` has `SwipeStack` (8.4): cards that a finger or the mouse swipes off,
each with its element all the time, so an undone one comes back from where it is, in mid-flight too.
The app marks a card `gone` to one of four sides, or back to null; a swipe only asks for it. Its
rules are core's (`packages/core/src/attendance/swipe.ts`: `swipeLean` and `swipeCommit` fit `lean`
and `decide` as they are), and count in the card's own widths and heights. A finger is `useFinger`
(`packages/ui/src/motion/finger.ts`), as in the sheet. CSS transitions move `translate` and `scale`
while the finger's Motion value is `transform`, so neither jumps the other.

A screen of the app that fails while it draws gives way to `lib/error-screen.tsx`, inside the shell
(`src/app/app/error.tsx`), so the student can open another one; the public pages show the same in
their own words. An error of the server's is SYS-500, the page's own SYS-900. "Try again" asks the
server for the page once more, which a script that never arrived needs too; without a connection it
only draws the page again, since a request would leave the app for the browser's own error page.

Since Stage 2 TG7 `/app/classes` lists the term's subjects, A to Z by short name, with their numbers
and their marks on the day it shows (`apps/web/src/features/attendance/`). That day is in the
address (`?date=`, `use-chosen-day.ts`), so a reload keeps it, choosing another asks the server for
nothing, and Back still leaves Classes. An address without one, or with a date that isn't on the
strip, means today. `useAddressParam` (`lib/use-address-param.ts`) does this for any choice: the
switch to Swipe is another. It shows the choice at once and writes the address 300 ms after the last
one: Safari lets an address change 100 times in 10 seconds, Next.js changes it twice each time, and
an arrow key held on the strip crashed the page in 2 seconds. A link pressed before that writes it
first (since TG9): Next.js drops a page that is on its way when the address changes meanwhile, so a
tab pressed right after a day didn't open.

A press shows at the tap and is taken back when it couldn't be saved (`use-marking.ts`). It writes
the mark that the card showed at the press (`saveMark`), never a change of the stored one: with
"Present" just pulled from another device, a press on it would clear it. Once it's saved, a toast
offers to undo exactly that press, on its own day (`lib/toasts.tsx`). The toast goes when the
student switches to Swipe, which has a button for that.

PERF-N-004 on Classes with 602 marks (medians of the browser's own Event Timing): with the CPU
slowed four times, as Lighthouse slows it for a phone, a mark shows in 72 ms, and another day too;
with six times, in 96 and 112, of which 30 to 40 pass before the page hears of the tap. Swipe's
buttons and its "Undo" take 72 and 120 ms, and a card stays under the finger at 60 frames a second
at both speeds. Two things had made it slower: every mark button was made anew for each day, and
React Compiler keeps nothing that a hook works out after an early return, so each mark drew all 127
days again. What must stay the same between two drawings goes into a hook of its own, as in
`use-chosen-day.ts`.

A screen gets the student's name and term, and the college's zone, weekend, minimum and its
programme's courses, from `useStudent()` in `academics`: shared data, kept on the device. A semester
changed on another device can show "No subjects yet" for a moment, until the next pull brings its
subjects. Until then the page of a subject made there says "No such subject".

The screens that wait for the student's data also share one way to do it (9.12).
`lib/loading.tsx` draws the blocks and "Still loading. Check your connection."; a device that can't
be read gives a `retry` for "Try again", which goes with its note, so the screen moves the focus.
While the server can't be reached for the student (no connection, or a session that couldn't be
refreshed on a weak one) a query of shared data goes on asking; any other error ends it at once and
is reported (`lib/sync/query-client.ts`). supabase-js gives an error as a plain object: throw it
through `lib/supabase/rows.ts`, or the report says nothing. The seed makes 18 students now: a
journey that changes data takes its own for each browser from `studentFor` in `e2e/journeys.ts`, and
wants them new.

Since Stage 2 TG6 `packages/ui` has the mascots' movements and the components that Classes, the
subject page and the header need. `Sheet` (9.6) asks to be closed through `onClose` and leaves when
`open` turns false, so a form may keep it. The focus then goes to its `opener`, the button that
opened it (for one opened from the menu, the menu's button). It weighs 38 KB gzipped with Radix and
Motion, so a screen loads it when it's first opened (TG9). `Menu` takes groups of links and actions,
and is the avatar's in the header (TG10). A press beside either only closes it: with Radix alone,
a finger's tap beside the menu also pressed the button under it, a mark for example. A gesture reads
the motion mode from `useMotionRootMode()`. A test that opens either in jsdom needs a stub for
`getAnimations` (`panels.test.tsx`). `MovingMascot` plays the idle loop of its mood (9.7) while it
can be seen; `Mascot` stays still and needs no JavaScript, for public pages. `Nucleotide` is the
onboarding finish, for Home's welcome card (TG10): at 96 px a shape it fits every phone while it
slides. `MarkButtons` reports every press, so the screen decides with core's `tapStatus`; it moves
only after a press, so another day's marks, under a label of their own, show at once. It needs the
whole width of a row on a 320 px phone, so ×2 goes elsewhere in the row. The mascots' moods are
core's (`packages/core/src/mascots/mood.ts`), from each subject's `attendanceTone`.

Since Stage 2 TG5 what TanStack Query holds (shared data, ADR-0008) is kept in the student's device
database until they sign out, however old (`apps/web/src/lib/sync/shared-data.ts`); queries wait
until it has been read. A query whose data changes shape takes one more on `SHAPE` there. Under the
app's header a banner says when changes need the student: a session that has ended (SYNC-202, "Sign
in") or changes refused five times (SYNC-204, "Retry").

Screens also share one way to the student's data on the device
(`apps/web/src/lib/sync/`, its line in `apps/web/CLAUDE.md`): `useDeviceData` follows it,
`writeOnDevice` changes it, and the running tab pushes 2 seconds after the last change (4.4.4), so
no screen asks for a push. A page first compares its student with the session cookie's
(`own-session.ts`), and asks again whenever the tab comes back into view: with another student's
session it loads again as theirs, and one whose session ended while it was open goes on saving. A
new tab syncs beside one still on an older release, each version under its own lock
(`SYNC_VERSION` in `packages/sync`), rather than taking the lock from it: 0.1.1 wouldn't notice and
would go on. A sign-out still reaches both and waits for both. The settings harness
(`/e2e/settings`) needs a session cookie now, which its tests make up (`e2e/made-up-student.ts`).

Since Stage 2 TG4 the offline engine keeps marks on the device and syncs them
(`packages/sync/CLAUDE.md`). The upgraded device database has a pull cursor of its own
(`cursor:2`), because a tab still on 0.1.1 shares the database, skips marks
and moves the old cursor past them. From this version on, the engine steps over what a newer
release left on the device (a table or a column it doesn't know), so a rollback keeps syncing; 0.1.1
can't always (Open issues). Tried on 24 Dec 2026 with the real 0.1.1 build beside this version in
one browser, Chromium and WebKit: both sync, this version gets every mark once it leads, and after
a rollback 0.1.1 sends the marks made offline. The engine talks to the server only with the session
of the database's own student (`lib/supabase/session-user.ts` reads it from the cookie; SYNC-202
otherwise), and a change the server settles drops the older refused ones of the same row. One change
that the server can't read no longer stops the others (30 Dec 2026): a NUL in a subject's name, as a
paste from a PDF can bring, had it refuse every push, so nothing synced and the chip said "Offline".
Typed text loses such characters where it is checked (`cleanText` in core) and again on its way up,
and a push that is refused whole goes again in halves (`transport.ts`).
`hasPulled` says whether a first pull has finished, so a screen can tell "none" from "not fetched
yet".

Since Stage 2 TG3 the database keeps `attendance_marks`, and `sync_push` and `sync_pull` carry them
(`supabase/CLAUDE.md`). A refused op comes back with the code of the rule that refused it, such as
`ATT-301` for a day later than tomorrow at the student's college.

Since release 0.1.1 (24 Dec 2026, ADR-0035) every form is the shared `Form`
(`apps/web/src/lib/forms/`): what is typed, ticked or pressed before the page's scripts load
counts (but not on onboarding's step 3), and the browser never puts a form's fields in the
address. A lint rule refuses a raw `<form>`. Onboarding's step 3 is a chunk of its own, so
`/onboarding` stays inside its budget.

Since release 0.1.0 (23 Dec 2026, [v0.1.0.md](../releases/v0.1.0.md)) production runs Stage 1: its
database has the migrations and the college pack, `/api/health` answers `db: "ok"`, and Google
sign-in is open to every Google account.

Since Stage 1 TG16 `/changelog` shows `apps/web/CHANGELOG.md` as `changeset version` writes it
(`public-site/changelog.ts`, with the legal pages' Markdown subset and line rules: anything else
fails the build), and each `/help/errors/<CODE>` page says what happened and what to do
(`publicSite.helpError.codes` in en.json), which `errors.test.ts` keeps equal to
`docs/error-codes.md`. Since 18 Dec 2026 staging's database has the migrations and the college
pack (`db-staging.yml`). Since 23 Dec 2026 staging has a stable address,
https://attendo-staging.vercel.app: a Vercel domain bound to `main`'s previews (the generated
`-git-main-` alias has answered 404 since the production switch). Staging has a Turnstile widget
of its own, "Attendo staging" (its sitekey on `main`'s builds, its secret as Preview's
`TURNSTILE_SECRET_KEY`), so it takes sign-ups. That secret also keys the rate-limit hashes, so a
preview or production build with Cloudflare's published test secret fails (`env-schema.ts`,
ADR-0033). Staging's Supabase Site URL is that address, and its redirect list allows it and every
preview. pnpm `overrides` (ADR-0021) keep Storybook's builder off two high advisories of `domutils`
(#73) and two of `html-minifier-terser` (#116). Since
the SEC-S-017 fix, every route but the calendar feed names the site's own origin in
`Access-Control-Allow-Origin` (`next.config.ts`), over the `*` Vercel's CDN would add, and the
preview check fails on `*`. Since TG15 the Release workflow (`release.yml`,
`scripts/release.mjs`, CONTRIBUTING.md) releases what a merged
`chore(release): X.Y.Z` PR versioned (ADR-0031), after running `nightly.yml` on the commit; a dry
run, the default, changes nothing, and a real one ends with the read-only public-page checks (tagged
`@production`) against production. The journeys sign in to a local Supabase stack with the 14.3 test
users (`.github/actions/local-supabase`), the nightly Lighthouse job measures Home and Classes as
one of them (`scripts/lighthouse-signed-in.mjs`), and the story checks compare screenshots in
Playwright's container image. Since TG14 `/privacy` and `/terms` show `docs/legal/privacy.md` and
`terms.md` (`public-site/legal-document.ts` reads their small Markdown subset when the page is
built, and anything else fails the build) under the date of `TERMS_VERSION`, which a test keeps
equal to the newest heading of `docs/legal/CHANGELOG.md`: a change to either document adds a heading
there and the same date in `apps/web/src/lib/legal.ts`. TG13 built `apps/web/src/features/public-site/`: the
landing page, the public header and footer, the 404 and 500, the SEO set (`publicPageMetadata`,
`JsonLd`, `sitemap.ts`, `robots.ts`, `manifest.ts`, `/llms.txt`, `lib/site-url.ts`), `/help`
(questions by topic from `publicSite.help.topics` in en.json, a search box, FAQPage JSON-LD, the
error codes), `/llms-full.txt`, `/about` (its story section waits for the Owner's copy) and a page
per error code in use (`/help/errors/<CODE>`, built from en.json's `errors`; TG16 adds what to do);
icons and share images come from `scripts/brand-images.mjs` (rerun it when a public page's title or
description changes). Since TG12 `/app/settings` (`apps/web/src/features/settings/`) has Academics,
Appearance and Account. Academics (`apps/web/src/features/academics/`, ONB-F-006) changes the
college, programme and semester with the onboarding steps (exported by `onboarding/index.ts`, with
their own save and labels), offers step 3's choices for a semester with no subjects, and adds,
edits, archives and restores the semester's subjects on the device (`subject-store.ts`, `watchRows`
in `packages/sync`); a screen's device write goes through `apps/web/src/lib/sync/device-write.ts`. A
theme or motion choice applies at once through a localStorage copy (`apps/web/src/lib/appearance/`)
that a nonce'd pre-paint script puts on `<html>` before the first paint, and is saved to
`user_preferences` through the sync engine; the copy follows the row (`watchRow` in
`packages/sync`). Reduced motion shows None unless Apple was picked on that device. Sign-out (4.4.9)
pushes first, warns with SYNC-205, stops sync in every tab, deletes the device database, then the
server ends the session and `/sign-in` loads afresh. A new section joins `READY_SECTIONS` in
`settings/sections.ts` and the `[section]` page. Since TG11 `/onboarding` is real
(`apps/web/src/features/onboarding/`): the step comes from what is saved (D4), steps 1 and 2 call
`set_academic_context`, step 3 saves subjects through the sync engine (`subject-store.ts`) and waits
for the push, and the finish calls `complete_onboarding` and opens `/app?welcome=1`
(`welcomePath()`), Home's one-time welcome card. Step 4 says class groups come later (Stage 4).
Since TG10 every page under `/app` sits in the shell (`apps/web/src/app/app/_components/`): the 9.6
navigation, the header with the sync chip, a 9.12 placeholder per tab, and a 120 ms fade between
tabs (MOT-U-002). `SyncProvider` (`apps/web/src/lib/sync/`) gives pages a TanStack Query client and
runs the sync engine in one tab at a time under a Web Lock; the other tabs follow its chip over a
BroadcastChannel. The shell's first load is 162.7 KB of its 220 KB. Since TG8 the six auth screens
are real (`apps/web/src/features/auth/components/`): each form checks its schema (`zod/mini`, loaded
after the page) and calls its server action; Turnstile loads only on sign-up and "Forgot password";
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` is required; component tests run in jsdom (ADR-0030);
`apps/web/package.json` declares `"sideEffects": ["*.css"]` so each page ships only its own code;
the auth pages count against the 150 KB public budget (`/sign-up` is at 149.6 KB). Since TG9
`packages/ui` has the 12 components (`@attendo/ui/components/<name>`, styles in
`@attendo/ui/components.css`, already imported by the app), `resolveTheme`/`watchTheme` (SET-F-010)
and `MotionRoot`; `pnpm --filter @attendo/ui test:stories` runs the story checks on a built
Storybook. Since TG7 `apps/web/src/features/auth` has the eight auth server actions (sign up, sign
in, forgot and reset password, resend verification, record consent, sign out, sign out everywhere)
and `/auth/callback`; Turnstile, the Upstash limits and the Pwned Passwords check run on the server,
and `UPSTASH_*` and `TURNSTILE_SECRET_KEY` are required. Since TG6 `packages/sync` is the offline
engine for subjects and preferences (Dexie, outbox, push, pull, chip, sign-out); the app wires it in
TG10 with `createRpcTransport` on its Supabase client. Since TG5 the database has `subjects`,
`user_preferences` and `sync_applied_ops`, and the RPCs `sync_push`, `sync_pull`,
`complete_onboarding` and `purge_sync_applied_ops`; rows travel as JSON keyed by column name. Since
TG3, `db reset` loads the NIT Trichy pack from `supabase/seed/`, CI applies it a second time, and
`db-staging.yml` applies it after staging's migrations. Stage 0 still waits for you: the restore
drill (after the age key, `attendo-backups` and staging's migrations), the language server, and UAT
(the list at the end of `stage-00-evidence.md`). On "accepted", tick TG19 and mark Stage 0 done
here. At the end of every later stage, add that stage's modules to `docs/security/threat-model.md`
and a line to its review log (SEC-S-030). Since TG17 each new requirement ID gets a row in
`docs/traceability.md` (CI fails on an ID a test names without a row). Since TG13 the required
checks are `ci`, `security`, `db`, `web (build and smoke)` and `pr (title, IDs, changeset)`, plus
the preview check below. Since TG16 `preview.yml` reports `preview (headers and Lighthouse)` as a
commit status on each PR's head commit, started by Vercel's `repository_dispatch` event; since 12
Dec 2026 it is one of `main`'s six required checks. If a preview's run fails before it reaches the
page, rerun it by hand: Actions › Preview › Run workflow on `main`, with the PR branch's preview
address and the head commit. Since TG15 `nightly.yml` runs the full Playwright set on four browsers,
Lighthouse and the audits at 02:00 IST. Since 31 Dec 2026 (#122, ADR-0038) the `web` job also runs
the app's real parts together on the local Supabase, without a browser (`apps/web/integration/`,
part of gate 7 in spec 15.5): that is where proof goes first for what crosses from the app to the
database, or from one device to another. Since TG16 `keep-alive.yml` queries both Supabase databases
every 3 days. Locally: the app with `pnpm dev` (http://localhost:3000), Storybook with `pnpm
storybook` (http://localhost:6006), the database with `pnpm exec supabase start` (see
supabase/CLAUDE.md). Vercel builds from the root `vercel.json`: `main` is staging, and
attendo-web-lovat.vercel.app serves the `production` branch, which only a release moves (since 17
Dec 2026).

## Owner steps coming up

- The old Google client secret (from November): say if Claude may disable it. Your first sign-ins
  on production (26 Dec 2026, with Google and by email) proved the new one, the Turnstile secret
  and the emails.
- Backups, before the next release: the TG16 step below. Production has students' data since
  26 Dec 2026, and the Release workflow stops until it can back that up (16.4).
- Stage 3 TG11: `ICAL_TOKEN_PEPPER` in Vercel, two random values of 32 characters or more, one for
  Preview and one for Production. No version with the calendar link builds without them.
- With the next release, for you to know: `/privacy` gets its version of 26 Dec 2026. It says that
  sign-up tells whether an email has an account, as you asked (ADR-0037), and names one more cookie.
- ADR-0034: 60 students an hour may sign up from one network, not the spec's 3. It was accepted
  under your "decide without me" instruction (23 Dec 2026); say if you want 3 back.
- ADR-0027: Sentry in the browser loads lazily, without browser traces. It was accepted under the
  same instruction; say if you want browser traces back.
- TG14: the UptimeRobot sign-up (`docs/ACCOUNTS_SETUP.md` 9).
- Never authorise a preview for a fork's pull request in Vercel: the `preview` workflow sends the
  bypass secret to the preview, and a fork's code could read it from the request.
- TG16 (`docs/runbooks/restore.md`): install age 1.4.0, run `age-keygen` on your own computer and
  keep the private key on your USB drive; then the private `attendo-backups` repo with the variable
  `BACKUP_AGE_PUBLIC_KEY`, the secrets `PROD_SUPABASE_DB_URL` and `STAGING_SUPABASE_DB_URL`
  (session pooler addresses) and the caller workflow from the runbook; the token
  `BACKUPS_DISPATCH_TOKEN` in this repository's `production` environment (step 5 there); then the
  drill together.
- TG19: install the TypeScript language server, then run the UAT.

## Open issues

- Stage 1 TG8, TG11: `/sign-up` is at 149.9 KB of the 150 KB public budget; the other auth
  pages, `/help` and `/onboarding` are between 146.0 and 147.1 KB (`/onboarding` since its step 3
  became a chunk of its own, ADR-0035). Anything more on those pages, or on every page's shared
  code, needs trimming first (or the Owner's call on the budget, ADR-0026). Loading views use CSS
  delays, not JavaScript. A module's whole used code goes to every page that has any of it, so what
  only `/app` needs goes into a file of its own (`icon-button.tsx`, Stage 2 TG7). A new lazy chunk
  anywhere can also regroup the shared ones: it cost every page 0.25 KB there.
- Stage 2 TG4: 0.1.1 doesn't know marks. When it runs on a device that has them (a rollback from
  0.2.0, or a tab left open from before it), it sends them, but it stops syncing at one that lost
  to a newer mark, or whose first try by 0.1.1 itself got no answer: it sends the same changes
  again each time, fetches nothing, and signing out fails with SYS-900. Nothing is lost, and a
  newer version on that device settles it, also in a tab beside the old one (TG5). For a rollback
  there's no cure but the next release, so v0.2.0's release record must say it
  (`docs/runbooks/incident.md` does). That record also names what ADR-0021 holds back of what the
  app ships: uuid 14 (#72).
- Stage 2 TG5: not tried yet, only possible: on an iPhone, a tab of an older release that Safari
  has put to sleep could hold back the upgrade of the device's database, so a new tab would wait
  until the old one is opened or closed. Playwright's WebKit never puts a tab to sleep: try it on a
  real iPhone in Stage 2's UAT. If it does, the new tab must say so.
- Stage 2 TG7: a script can't open the date picker on an iPhone, so a see-through date field lies
  over the calendar button and takes the tap (since TG9; until then it lay beside the button, over
  the day's pill). Playwright has no real iPhone: try it in Stage 2's UAT.
- Stage 2 TG11: Playwright can't install a site. In a plain Chromium the browser finds nothing in the
  way and "Install app" is in the menu; try it on a real Android phone in Stage 2's UAT, and on an
  iPhone "Add to Home Screen", then opening that app without a connection.
- Stage 2 TG12: Classes, opened by its own address on a device that is new, shows its largest text, a
  subject's name, after some 5 s on Lighthouse's slow phone: the app's scripts come first, then the
  student's data. PERF-N-001 asks for 2.5 s in three visits of four. Most people's first page is
  Home, which passes, and later visits have both pages within a second. What students' own phones
  need, Speed Insights will tell once it is on (OPS-N-005).
- Stage 2 TG9: two devices that each add the same course while both are offline end up with it twice.
  A subject's ID is a new one (4.4.3), and a code is compared only with the subjects that the device
  knows. The student archives one of them, and its marks stay with it. Making one subject of two
  would need a rule of its own for their marks.
- Stage 2 TG10: Home shows all its cards until the device has said which of them the student hides.
  Nobody can hide one yet. Stage 3's control (#136, not merged yet) keeps the last layout where the
  first paint has it. What it leaves is the first visit on a new device: the attendance card shows
  there until the first sync, also to a student who hides it. For the Owner to confirm.
- Stage 3, once its parts are on `main`: nothing limits how many classes or events a student saves
  (`sync_push` could), and a password reset leaves a calendar link on without saying so. For the
  Owner to confirm: `robots.txt` lets calendar apps in to `/api/ical/`, and "Sign out everywhere"
  leaves a calendar link on, and says so.
- Stage 1 TG12: after a session that ended without a sign-out, the next student on that browser sees
  the last one's theme until their own first sync: the copy that the first paint reads doesn't say
  whose it is.
- Stage 1 TG11: subjects saved for a semester the student then left by going Back in onboarding
  stay on the device and sync as subjects of that term. If the server refuses them (a term of
  another programme), they stay queued and step 3 keeps showing SYNC-203, then SYNC-204, since it
  looks only at the current term's subjects: drop them there before a second programme opens.
- Stage 1 TG14: the legal templates describe the whole product as specified, each part "when
  you use it". Export and account deletion in Settings arrive in Stage 8, so until then the policy
  asks students to write to the grievance contact, and an account is deleted by hand (Supabase ›
  Authentication › Users › Delete user: every personal row cascades), after checking the request
  came from its email address; update both documents (and `TERMS_VERSION`) when Stage 8 ships
  them. The policy names Vercel Web Analytics as the only analytics allowed,
  though none is added yet (PERF-N-015).
- Stage 1 TG13: the footer's Status link waits for the UptimeRobot status page (an Owner step,
  `docs/ACCOUNTS_SETUP.md` 9). On the landing page the sections about groups, the timetable, tasks
  and grades show mascots where 10.1 wants real screenshots: each waits for its stage's screens
  (Stages 3, 4, 6 and 7). On previews Lighthouse skips "is crawlable" (Vercel marks previews
  noindex); on production's `/` PageSpeed Insights passes it (100 in all four categories, 23 Dec
  2026). The preview check has Vercel keep the bypass in a cookie, which Lighthouse's own robots.txt
  fetch needs, and Vercel's toolbar is Off for pre-production deployments (17 Dec 2026): it ignores
  `x-vercel-skip-toolbar` on pre-rendered pages, and the CSP blocks its script there. When the
  preview check fails, its log names the audits (`scripts/lighthouse-failures.mjs`). `/about`'s
  story section says the story is coming until the Owner supplies it (19.3). `/help`'s answers and
  the landing page say of what later stages bring that it "arrives in a later update" (since Stage 2
  TG14): each stage takes its own away. A root `global-error.tsx` waits for Stage 10's polish (it
  renders outside every layout, so its words would mean shipping en.json to the browser); until then
  an error in the root layout, in the app's shell itself, in the console or on an auth page
  (`/sign-up` has no room for an error screen) shows Next's own page.
- Stage 1 TG12: changing the semester in Settings › Academics keeps each semester's subjects
  (nothing is archived); archiving the old term's subjects is ACAD-F-002's move (Stage 3).
  "Academics changes reach the server" is proved by TG15's `journey-academics.spec.ts` (a seeded
  student, the local Supabase, a second browser reading back). When the server has subjects the
  device hasn't pulled yet, the list waits for the pull with no end of its own (the header chip says
  offline or error, and the note after 10 seconds says to check the connection).
- Stage 1 TG8: Google's sign-in screen names `<project ref>.supabase.co` instead of "Attendo".
  Google shows an app's name only once its branding is verified, which needs proof of owning every
  authorized domain, Supabase's too (`docs/handoff/12-dashboard-gaps.md`, Google Cloud). A custom
  domain on Supabase costs money (0.5). A free way would be Attendo's own OAuth callback with
  Supabase's `signInWithIdToken`: a change to AUTH-F-009, so the Owner's call if students mistrust
  the address.
- Stage 1 UAT (23 Dec 2026): Gmail filed the first confirmation email under Spam (Supabase's
  default text, from a new address, with a link to supabase.co). Both emails are Attendo's own
  since then, linking to the site itself, and the next one landed in the Owner's inbox, after
  they had reported the first as not spam; a new student's Gmail may still judge otherwise, so
  the screens name the spam folder. If many mails go there, only a domain of Attendo's own with
  its own mail records would settle it, which costs money (0.5: the Owner's call).
- Supabase Auth takes calls made straight to it with the publishable key, past Turnstile and the
  Upstash limits (threat model, accepted risks): a script could use up the project's 100 auth
  emails an hour. If that ever happens, turn on Supabase's own CAPTCHA check (Authentication ›
  Attack Protection) and pass it the Turnstile token; `/sign-in` and "Resend email" then need the
  widget too, and "sign up again" on `/verify-email` stays as it is.
- Stage 1 TG7 (AUTH-109): only email sign-in checks `suspended_until`; a suspended student who
  signs in with Google gets in. Close the gap with suspension itself (CON-F-002, CON-F-004, Stage
  4): the Google callback checks the same column before it lands. The calendar feed of Stage 3
  (`ical_feed`, #127) looks neither at it nor at `deletion_requested_at`, which nothing sets yet.
- Stage 1 (14.1 Visual): since TG15 the story checks compare every story in both themes with a
  baseline made in Playwright's container image (`packages/ui/e2e/__screenshots__/`), in CI too;
  a look changed on purpose remakes its baselines (`packages/ui/CLAUDE.md`), so the pull request
  shows the image diffs. Upgrading `@playwright/test` means upgrading that image with it.
- Quiet output: every `vitest.config` imports `vitestReporters` and every `playwright.config`
  `playwrightReporter` from `@attendo/config/reporters` (apps/web does since TG10).
- Since TG15 every `/app` page runs under axe in both themes as a seeded student, and so do
  `/welcome` (student6 has no consent yet) and `/onboarding` (journey 1); `/console` waits for
  staff with MFA (Stage 4). The journeys need the local Supabase with the test users
  (`.github/actions/local-supabase`, `pnpm seed:test-users`; how to run them locally is in
  `apps/web/CLAUDE.md`).
- The console needs a platform role and an `aal2` session (SEC-S-005), so no one can open it
  until MFA enrolment exists (Stage 4).
- Stage 1 (AUTH-F-005): since TG7 every Supabase client sets the cookie options (30 days, Lax,
  `Secure` off localhost). You chose on 12 Dec 2026 to keep them readable by the browser client
  (ADR-0029), so TG10 wires sync through the browser client as planned. Both projects sign with
  an asymmetric key, so `getClaims` can verify locally.
- Since TG13 the `security` job runs OSV-Scanner online in CI. The cloud sessions can't reach
  api.osv.dev; there, `osv-scanner scan source -L pnpm-lock.yaml --offline-vulnerabilities
  --download-offline-databases` works (the database comes from storage.googleapis.com). What it
  finds below high doesn't block (see "Dependabot security updates" below).
- PERF-N-003: public pages are at 137.3 KB of their 150 KB budget (ADR-0026) before any Attendo
  code. Stage 1's landing page has about 12 KB to spend; split anything bigger.
- Turbo `--affected` and cached results apply only to pull requests; `main` runs every task with
  `--force`, so an input Turbo doesn't hash (the Node 26 patch release CI picks, the runner image)
  shows up on `main` at the latest. `turbo.json` hashes `.nvmrc`, `.npmrc` and
  `pnpm-workspace.yaml` for every task.
- Semgrep (CI) is pinned, its PyPI dependencies are not. Pin them with a hashed requirements file
  if a Semgrep run ever changes without a version bump.
- Since TG12 the internal job routes are guarded placeholders. Each job's stage adds its work, the
  service-role client (`SUPABASE_SERVICE_ROLE_KEY`, then required) and the `job_runs` row of
  OPS-N-004: tick in Stage 5, daily with the purges and archiving (Stages 4 and 8), weekly with
  the console's System page (Stage 9). TG16's keep-alive calls
  production's `/api/health` and each database's `health()`.
- SEC-S-010: no user-facing route handler changes state yet. The first one (Stage 1) adds the
  shared check: `POST` with JSON only and `Origin` equal to `SITE_URL`.
- Since TG14 the `preview` workflow sends the bypass secret as a header on every request the page
  makes, to any host (Chrome's extra headers can't be limited to one). The public pages request
  only their own origin today, and `lighthouserc.cjs` blocks Sentry's hosts, which only get
  traffic on an error. When `/sign-in` loads Turnstile (Stage 1), the header would reach
  Cloudflare too: switch to Vercel's bypass cookie or block that host then.
- Since TG15 the nightly Lighthouse job measures `/app` as a seeded student (90 or more,
  PERF-N-002; since Stage 2 TG12 with a week of marks, and Classes too) on its own local stack,
  beside `/` and `/sign-in`; the preview check can't, because staging (tables since 18 Dec 2026)
  has no test users. It failed on 21 and 23 Dec 2026 (IST) on
  Total Blocking Time, largely through the check itself: its runs shared one Chrome, and
  Lighthouse's debugger walked what earlier loads had left on the page's heap just as the next one
  started. Since #76 every run has a new Chrome, and a page's score is the median of its runs.
  Building the check showed the shell's tab fade (MOT-U-002) also ran on the first page of a visit
  and held back its largest paint (82 to 88); it now follows a tab switch only (93 to 97 locally).
- Since TG15 the page checks fail on console warnings too (PUB-N-012), except WebKit's notice
  that the pages aren't cross-origin isolated: SEC-S-028's opener policy without an embedder
  policy, which Turnstile's frame rules out (ADR-0032). The WebKit runs see it after a second
  page load in a tab. They also fail on anything the CSP blocks, even when the code catches it: a
  new library that writes code at run time (`new Function`) needs that turned off, as
  `packages/db` does for Zod.
- Browser Sentry has no performance traces and misses errors from before it loads (ADR-0027).
  Releases upload no source maps yet, so its browser stack frames are minified (ADR-0031); the
  upload, with the Sentry token it needs in Vercel's Production environment (an Owner paste),
  comes at the latest in Stage 10.
- The guard hook is a guardrail, not a security boundary: it allows anything it can't parse, such
  as a file read inside `$(...)` in double quotes or a script run with `node -e`.
- Dependabot security updates (on since 12 Dec 2026) can't fix the 5 advisories open on 31 Dec 2026,
  2 in `glob` (1 moderate, 1 low) and 3 in `minimatch` (moderate), so those runs end in "update not
  possible": tools that need an older major keep the bad version in the lockfile. Only tools have
  them, Storybook's and ESLint's and those with which Sentry and Serwist take part in the build.
  `pnpm audit --audit-level=high` and OSV stay green.
- Since Stage 1 TG4, `profiles.display_name` written straight through the API (the column grant
  of Stage 0) skips the control-character rule that `record_consent` and the core rule apply. Add
  the check in a later migration once `handle_new_user` cleans metadata names the same way, so a
  sign-up never loses its profile. Pack topic items and grading entries have no per-item length
  limit yet (Stage 9).
- `purge_sync_applied_ops()` (PRV-P-007) exists and is tested, but nothing calls it yet: the
  daily job is a placeholder and the app has no service-role client or
  `SUPABASE_SERVICE_ROLE_KEY` in Vercel. Wire it into `/api/internal/daily` when the internal jobs
  get the service role (by Stage 5, which needs `CRON_SECRET` too); until then the op log grows by
  one small row per synced change.
- The 6.6 preference shapes (`notification_prefs`, `focus_settings`, `home_layout`) are checked
  in SQL only as JSON objects of at most 2,000 bytes (Stage 1 TG5). The stages that edit them
  (5, 6 and 3) add field checks, such as `minutes_before` in 5, 10 or 15, to `sync_push` or the
  table (4.6, SEC-S-007).
- Synced row IDs share one primary key per table. A student can't overwrite another's row
  (`sync_push` rejects it), but one could take a predictable UUID v5 first, so its owner's op is
  refused for good. Subjects use v7, preferences must use the user's ID, and a mark's ID is
  recomputed from its row (`natural_key_id`, Stage 2 TG3). `syllabus_progress` (Stage 6) needs the
  same check.
- `sync_push` refuses every mark of a college whose `timezone` Postgres doesn't know. Only the
  seed sets it today; the pack editor (Stage 9) must check it against `pg_timezone_names`.
- Seed cleanup (D5) is deferred: the seed files only upsert, so a row removed from a CSV, or one
  whose natural key changes (an event's title, an outcome's position), stays beside its
  replacement. Until a later task group adds the cleanup (it needs another Semgrep exception you
  approve, or a migration-defined function the files call), such a change needs a hand-written
  migration that deletes the old row.
