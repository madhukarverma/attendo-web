# ADR-0036: The service worker is made by `next build`, and keeps no page with a student's data

- Status: Accepted
- Date: 2026-12-28

## Context

Spec 4.8 asks for a service worker that keeps the build's files and `/offline`, opens the pages
under `/app` from a copy when the network takes more than 3 seconds or is gone, and never keeps
`/api`, `/auth`, `/console` or anything of Supabase's. Three things shape how:

- `@serwist/next` (3.3) builds the worker with webpack, and Attendo builds with Turbopack
  (ADR-0004). For that its makers name `@serwist/cli`, which uses `esbuild`. The Owner approved both
  with the Stage 2 plan on 24 Dec 2026 (its decision D1), and D3, which pages open without a
  connection.
- Vercel runs `next build` with an adapter of its own, which has already moved the build's files
  away when the command ends. A second step after it, as D1 had it, passed everywhere but there.
- A copy of a page runs only with the scripts of its own build, and it names the student it was made
  for.

## Decision

**Building it.** `next build` makes the worker too, in the hook that it calls once the code is
compiled (`compiler.runAfterProductionCompile`, with `apps/web/serwist.config.ts`). So Vercel, CI
and a laptop make it the same way, with one command. `serwist` 9.6.0 is in the worker;
`@serwist/cli` 9.6.0 and `esbuild` 0.28.2 are for building only. `@serwist/next` isn't installed:
nothing here needs it. A preview and a release are asked for the worker and for every file on its
list (`scripts/check-service-worker.mjs`), since one missing file would keep it from installing, and
whether the offline page and the landing page name a file that isn't on it, since the worker doesn't
keep such a page.

**Each build is a release of its own.** `/offline` gets a random name for its version in each build,
and the worker's copies are kept under that name. A new worker brings its own as it installs, waits
until it takes over, and then deletes the older ones.

**When a new release takes over** (`apps/web/src/lib/pwa/new-release.ts`,
`apps/web/src/sw/open-pages.ts`). Pages come from the network first, so one that is opened while the
new worker waits is of the new release already. Each page of the app asks the waiting worker whether
it has all the scripts and styles that the page runs:

- If it has them, the page has nothing to be told. If no other page of the site is open either, the
  worker takes over, unseen.
- If it hasn't, as with a tab that has been open since before the release, "A new version is ready"
  shows, with "Reload" and a button that closes it, until one of them is pressed (the plan's
  clarification o). "Reload" has the new worker take over and loads that tab only. While the message
  shows, the page keeps what it has at the bottom clear of it (`--ui-toast-room` in the UI kit), and
  it waits while another message, a sheet or a menu shows.

Nothing reloads by itself. The worker answers a page at once and takes over a second later: until
then a page that has just been left still counts as open, and the older worker is busy with the one
that follows it. Asked for in that second, the takeover hadn't come after 8 seconds in one of the
ways Chromium was tried (a private window with Playwright's settings); asked for a second later, it
always came.

**Looking for a new release** is the browser's work whenever a page is opened. No page looks by
itself, as pages did until 31 Dec 2026. Safari takes what is asked of a registration in turn, its
own look, a second after a page opened, included. A page that had asked for one more look, and was
left before its turn came, held up the line for good, also after its tab was closed (WebKit 27.2):
in no tab could a page register the worker, no new release came, and the pages opened next weren't
kept. So a page has the active worker look (`look` in `apps/web/src/sw/open-pages.ts`), which goes
on when the page is left, and takes 10 seconds at most: a silent network would keep it from handing
over to the next. It does so when the student comes back to a tab that stayed open, at most once an
hour, and before it speaks of a release that waited already as the page opened. That one may not be
the site's any more, after yet another or when it was taken back, and a page that came from the
server is of the one that is. For the same reason a page takes the registration that is there
(`getRegistration()`), which waits for nothing, and registers the worker only when there is none.

**Syncing in the background** (4.4.7, D4). While changes wait for a connection, the page has the
browser note the tag `attendo-sync`. Chrome and Edge wake the worker once there is a connection, and
it asks one open page of the app to sync, because the session stays with the pages. With none open
the changes go up when the app is opened next. Safari has nothing of the kind; there, as everywhere,
the pages sync by themselves.

**Installing** (D7). "Install app" is in the avatar's menu while the browser offers it: Chrome and
Edge, on Android and computers. Nothing pops up by itself. `/help` has the steps for iPhones. The
installed app asks the browser not to clear its data when the device runs out of space.

**Taking it away.** `apps/web/src/sw/remove.ts` is a worker that deletes every copy and removes
itself. Each build makes both; in an emergency one constant in `apps/web/serwist.config.ts` has the
site serve this one, at the same address (`docs/runbooks/incident.md`). It asks for the takeover
every 3 seconds, and not sooner. Asked for only once, while a page was still loading, it hadn't come
after a minute. Asked for at once, it could come in the middle of a page's loading: Chromium then
failed some of what the page was asking for, in 61 of 500 page loads on GitHub's machines (30 Dec
2026). The browser tests take the workers from the build and not from the site, so they pass in that
release too. Tried once on Vercel, on 28 Dec 2026: Chrome opened a preview, which then got a build
that served `remove.ts`; at the next opening of a page it had no worker and no copy left.

**What it does with a request** (`apps/web/src/sw/requests.ts`):

| Request | Answer |
|---|---|
| The build's scripts, styles, fonts and icons, and `/offline` | The copy made when it was installed |
| A page on D3's list | The network, for up to 3 seconds; then the kept copy; then `/offline` |
| What Next.js fetches for a pressed link to one | The network, for as long; then Next.js opens the page afresh, and so from its copy |
| Another page under `/app`, a sign-in screen, `/welcome`, `/onboarding` | The network; `/offline` without one |
| A public page | The kept copy at once, and a fresh one for next time; `/offline` without either |
| `/api`, `/auth`, `/console`, Supabase, anything but opening a page | As if there were no worker |

Next.js opens a page afresh when it gets an answer that isn't its own, so an empty one is enough,
also where the network fails: Next.js would then do the same. What it fetches ahead, and for links
to other pages, is among the last. There is no navigation preload: it would use up the one-time
links in Attendo's emails.

**A network that is silent** (`apps/web/src/sw/network.ts`, TG12). On weak Wi-Fi a phone counts as
connected while nothing gets through, and browsers wait minutes for an answer. So once an answer has
taken more than the 3 seconds, and none has come since it was asked for, a copy stands in at once
for half a minute, or until one comes in time: each request still goes out, to hear that. Else every
page would cost the 3 seconds, and a pressed link 6. Where there is no copy, the network has all the
time it needs.

**Which pages it keeps** (`apps/web/src/lib/pwa/kept-pages.ts`). Home, Classes and the subject page,
and since Stage 3 the timetable and the calendar, as soon as it runs; the other tabs, Settings and
Settings › Appearance from their first visit.
Their HTML holds the student's ID and nothing else of theirs. The worker fetches each copy itself,
at the page's plain address: what the student opened could have more in it. It keeps no redirect, no
error, and no page that names a file it doesn't have, which is what the server sends while an update
waits. The older copy of a public page goes then, so the next visit fetches it: the terms can't stay
last month's because Attendo is always open somewhere. The landing page's pictures don't count
(TG13): the worker doesn't fetch them, since the app shows none of them, and the page is kept all
the same. Without a connection it shows those that the browser's own cache still has.

**One copy answers every address of a page**, `/app/classes?date=…` and any subject included. So
what a kept page draws first never depends on the `?…` or on the subject: it reads those with
`useAddressParam()`, `useInAddress()` (`apps/web/src/lib/use-address-param.ts`) and the address,
once it runs. React would refuse a copy that differs from what it draws first.

**Whose the copies are.** The page puts an empty cache named for its student beside them, and
without one the worker keeps no page of the app. `forgetPages()` deletes that mark first and then
the copies: at sign-out, before the session ends, and when the session in the cookie is another
student's (4.4.9).

**Starting it** is for `/app` only, once the page is idle, and never in `next dev`. Public pages
don't load it.

## Consequences

- After one visit, Home, Classes and every subject open without a connection, also days later, and
  marks are saved on the device until there is one. `apps/web/e2e/offline.spec.ts` shows it in four
  browsers. An iPhone gives an app on the Home Screen a storage of its own, so there it has to be
  opened with a connection once more, and may ask the student to sign in again.
- With each release a device fetches the files that changed and the pages it had kept, five at
  least. At the first visit it is about 2.5 MB unpacked, less what the page has loaded itself, after
  the page is idle.
- A page that takes over 3 seconds shows the last copy instead. A public page can be one visit old.
- A kept page comes with the CSP nonce that it was sent with (SEC-S-028), so the nonce is the same
  each time that copy opens. The policy is otherwise the one of its release.
- The lockfile has 78 more packages, nearly all for building only. The daily advisory checks read
  them (SEC-S-029).
- A worker stays in the browser until another takes its place. A rollback to 0.1.1, which has none,
  leaves it there: students see 0.1.1 with a connection, and the copies without one.
- When one tab has loaded the new release by "Reload", another that is still on the older one can
  miss a part that it loads late, as before there was a worker: Vercel serves the newest build only.
  That tab says that a new version is ready too.
- Next.js calls `runAfterProductionCompile` a stable option, and an upgrade that drops it fails the
  check above, not silently.

## Alternatives considered

- `next build && serwist build`, D1's own words: the second step finds no files on Vercel.
- `next build --webpack` with `@serwist/next`, ADR-0004's fallback: every page's JavaScript would
  change size, with `/sign-up` 0.1 KB under its budget (PERF-N-003).
- A worker written by hand: the list of files, their versions and the clean-up would be ours to get
  right, in the one part that a reload doesn't replace.
- Having the page itself give up on a pressed link (TG12): it would open afresh, and wait for the
  network once more in the worker.
- Keeping each page as the student opens it (4.8's words): a subject not opened online yet would
  show "You're offline", and the copy would hold whatever that visit had in it.
- Telling every page that a new version waits (4.8's words): after each release the first visit
  would show it to a student who has the new version on the screen.
- Taking over as soon as it has installed (`skipWaiting()`): a tab of the older release would lose
  its files while the student uses it.
- Remembering whose the copies are in the database or in `localStorage`: the worker can't read the
  second, and opening the first in the worker would hold up its deletion at sign-out.
