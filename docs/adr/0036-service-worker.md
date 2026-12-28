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
list (`scripts/check-service-worker.mjs`), since one missing file would keep it from installing.

**Each build is a release of its own.** `/offline` gets a random name for its version in each build,
and the worker's copies are kept under that name. A new worker brings its own as it installs, waits
until no page of the older one is open (or the student says "Reload"), and then deletes the older
ones.

**What it does with a request** (`apps/web/src/sw/requests.ts`):

| Request | Answer |
|---|---|
| The build's scripts, styles, fonts and icons, and `/offline` | The copy made when it was installed |
| A page on D3's list | The network, for up to 3 seconds; then the kept copy; then `/offline` |
| Another page under `/app`, a sign-in screen, `/welcome`, `/onboarding` | The network; `/offline` without one |
| A public page | The kept copy at once, and a fresh one for next time; `/offline` without either |
| `/api`, `/auth`, `/console`, Supabase, anything but opening a page | As if there were no worker |

Next.js's own requests for the page behind a link are among the last: without a connection they
fail, and Next.js opens the page afresh, which the worker answers. There is no navigation preload:
it would use up the one-time links in Attendo's emails.

**Which pages it keeps** (`apps/web/src/lib/pwa/kept-pages.ts`). Home, Classes and the subject page
as soon as it runs, and the other tabs, Settings and Settings › Appearance from their first visit.
Their HTML holds the student's ID and nothing else of theirs. The worker fetches each copy itself,
at the page's plain address: what the student opened could have more in it. It keeps no redirect, no
error, and no page that names a file it doesn't have, which is what the server sends while an update
waits. The older copy of a public page goes then, so the next visit fetches it: the terms can't stay
last month's because Attendo is always open somewhere.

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
  browsers. An iPhone gives an app on the Home Screen a storage of its own, so the student signs in
  once more there.
- With each release a device fetches the files that changed and the pages it had kept, three at
  least. At the first visit it is about 2.5 MB unpacked, less what the page has loaded itself, after
  the page is idle.
- A page that takes over 3 seconds shows the last copy instead. A public page can be one visit old.
- A kept page comes with the CSP nonce that it was sent with (SEC-S-028), so the nonce is the same
  each time that copy opens. The policy is otherwise the one of its release.
- The lockfile has 78 more packages, nearly all for building only. The daily advisory checks read
  them (SEC-S-029).
- A worker stays in the browser until another takes its place. The incident runbook will say how to
  take a broken one away, before the first release that has one (0.2.0).
- Next.js calls `runAfterProductionCompile` a stable option, and an upgrade that drops it fails the
  check above, not silently.

## Alternatives considered

- `next build && serwist build`, D1's own words: the second step finds no files on Vercel.
- `next build --webpack` with `@serwist/next`, ADR-0004's fallback: every page's JavaScript would
  change size, with `/sign-up` 0.1 KB under its budget (PERF-N-003).
- A worker written by hand: the list of files, their versions and the clean-up would be ours to get
  right, in the one part that a reload doesn't replace.
- Keeping each page as the student opens it (4.8's words): a subject not opened online yet would
  show "You're offline", and the copy would hold whatever that visit had in it.
- Remembering whose the copies are in the database or in `localStorage`: the worker can't read the
  second, and opening the first in the worker would hold up its deletion at sign-out.
