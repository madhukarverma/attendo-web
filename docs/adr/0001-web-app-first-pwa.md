# ADR-0001: Web app first, mobile-first and installable as a PWA

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo already exists as an Android app, but the new product has to reach every student in the
batch, whatever phone or laptop they use (spec 1.1, 1.2). The Android app, and any sync with it,
is out of scope (1.3). Everything must run on free tiers with no card on file (ADR-0002), and
app store accounts cost money. Students mark attendance in or right after class, mostly on a
phone and sometimes with a weak connection, so the app has to work offline (4.4, 4.8).

## Decision

- Attendo Web is a web app built from one codebase (`apps/web`, spec 4.2).
- The design is mobile-first and responsive, with the breakpoints and layout rules in 9.9
  (phone < 640, tablet 640 to 1023, desktop from 1024, 44 px touch targets, safe areas).
- It's installable as a Progressive Web App (4.8): a manifest with `display: standalone` and
  `start_url: /app`, and a Serwist service worker that precaches the app shell and `/offline`.
- No native or store-packaged app is built in v1.

## Consequences

- One codebase serves Android, iOS and desktop. Releases reach everyone on the next load, with
  the "A new version is ready" toast (4.8), and with no store review.
- No store fees: Google Play's one-off fee and Apple's yearly fee are both avoided.
- iOS delivers Web Push only to a PWA added to the Home Screen, so the app explains how
  (NTF-F-001).
- Safari may clear script-written storage for sites that aren't installed and haven't been used
  for a while. Personal data lives on the server once synced (ADR-0007), so only unsynced changes
  are at risk; the sync status chip shows pending work (4.4.8).
- Some native features aren't available, such as home-screen widgets. None are in scope.

## Alternatives considered

- Extend the Android app: leaves out iOS and laptop users, and the new spec replaces its look
  (ADR-0012).
- React Native or Expo: a second toolchain, store fees, and not in the approved library list (3.3).
- Wrapping the web app with Capacitor: adds store fees and builds for little gain over a PWA.
