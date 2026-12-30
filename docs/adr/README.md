# Architecture decision records

Each file records one lasting decision: why it was made, what was decided, what it costs and what
else was considered. ADRs 0001 to 0023 are the locked decisions in spec section 2; don't re-open
them. To change one, write a new ADR that supersedes it.

## Index

| ADR | Title | Status | Date |
|---|---|---|---|
| 0001 | [Web app first, mobile-first and installable as a PWA](0001-web-app-first-pwa.md) | Accepted | 2026-12-10 |
| 0002 | [All services on free tiers only](0002-free-tiers-only.md) | Accepted | 2026-12-10 |
| 0003 | [Monorepo with pnpm workspaces and Turborepo](0003-monorepo-pnpm-turborepo.md) | Accepted | 2026-12-10 |
| 0004 | [Next.js (App Router) with TypeScript, hosted on Vercel Hobby](0004-nextjs-on-vercel-hobby.md) | Accepted (the webpack fallback superseded by ADR-0036) | 2026-12-10 |
| 0005 | [Supabase as the backend, with Row Level Security on every table](0005-supabase-backend-with-rls.md) | Accepted | 2026-12-10 |
| 0006 | [Sign-in with Google, or email and password](0006-sign-in-google-and-email.md) | Accepted | 2026-12-10 |
| 0007 | [Personal data is offline-first, synced through the protocol in 4.4](0007-offline-first-personal-data.md) | Accepted | 2026-12-10 |
| 0008 | [Shared data is online, cached for offline reading](0008-shared-data-online-cached.md) | Accepted | 2026-12-10 |
| 0009 | [Multi-institution data model from the start; launch with NIT Trichy only](0009-multi-institution-data-model.md) | Accepted | 2026-12-10 |
| 0010 | [Web Push, sent from a Next.js route that pg_cron triggers every minute](0010-web-push-from-pg-cron.md) | Accepted | 2026-12-10 |
| 0011 | [Calendar sync is a one-way, per-user secret iCalendar feed](0011-ical-calendar-feed.md) | Accepted | 2026-12-10 |
| 0012 | [A new "bold and playful" visual identity, not the Android look](0012-bold-and-playful-identity.md) | Accepted | 2026-12-10 |
| 0013 | [Motion modes "Apple" and "None", in a registry open to more modes](0013-motion-modes-registry.md) | Accepted | 2026-12-10 |
| 0014 | [Themes staged, Light and Dark first](0014-staged-themes.md) | Accepted | 2026-12-10 |
| 0015 | [Roles: group roles for classes, platform roles for staff](0015-roles.md) | Accepted | 2026-12-10 |
| 0016 | [Attendance minimum 75% per subject, configurable; no leave or on-duty types](0016-attendance-minimum.md) | Accepted | 2026-12-10 |
| 0017 | [Grades include SGPA and CGPA from credits and grade points](0017-grades-sgpa-cgpa.md) | Accepted | 2026-12-10 |
| 0018 | [Every user-facing error carries a stable code](0018-stable-error-codes.md) | Accepted | 2026-12-10 |
| 0019 | [Trunk-based development, Conventional Commits, SemVer and Changesets](0019-trunk-based-conventional-commits-semver.md) | Accepted (the version step superseded by ADR-0031) | 2026-12-10 |
| 0020 | [English only at launch, behind an i18n layer (next-intl)](0020-english-behind-i18n.md) | Accepted | 2026-12-10 |
| 0021 | [Pinned versions of every tool and package](0021-pinned-versions.md) | Accepted | 2026-11-27 |
| 0022 | [No load balancer or server management](0022-no-load-balancer.md) | Accepted | 2026-12-10 |
| 0023 | [Split content security policy: nonces on dynamic pages, a static policy elsewhere](0023-split-csp.md) | Accepted | 2026-12-10 |
| 0024 | [Agent tooling: hooks, rules, reviewer, skills, lint plugins](0024-agent-tooling.md) | Accepted | 2026-12-10 |
| 0025 | [Vercel builds apps/web from the repository root](0025-vercel-root-build.md) | Accepted | 2026-12-11 |
| 0026 | [Public pages may load 150 KB of JavaScript](0026-public-page-js-budget.md) | Accepted | 2026-12-11 |
| 0027 | [Sentry in the browser loads after the page, as a bare client](0027-sentry-browser-lazy.md) | Accepted | 2026-12-11 |
| 0028 | [Simple state changes are CSS transitions timed from the motion registry](0028-css-transitions-from-registry.md) | Accepted | 2026-12-12 |
| 0029 | [The Supabase session cookies stay readable by the browser client](0029-readable-session-cookies.md) | Accepted | 2026-12-12 |
| 0030 | [Component tests render in jsdom](0030-jsdom-for-component-tests.md) | Accepted | 2026-12-12 |
| 0031 | [Releases take their version from a version PR, and ship without source maps for now](0031-release-version-pr-no-source-maps-yet.md) | Accepted | 2026-12-17 |
| 0032 | [Pages are not cross-origin isolated, and WebKit's notice about it is expected](0032-no-cross-origin-isolation.md) | Accepted | 2026-12-17 |
| 0033 | [Staging lives at attendo-staging.vercel.app, with a Turnstile widget of its own](0033-staging-address.md) | Accepted | 2026-12-23 |
| 0034 | [60 students an hour may sign up from one network](0034-sign-ups-on-a-shared-network.md) | Accepted | 2026-12-23 |
| 0035 | [Forms work before their scripts load](0035-forms-before-their-scripts.md) | Accepted | 2026-12-24 |
| 0036 | [The service worker is made by `next build`, and keeps no page with a student's data](0036-service-worker.md) | Accepted | 2026-12-28 |
| 0037 | [Sign-up says when an email already has an account](0037-sign-up-says-an-account-exists.md) | Accepted | 2026-12-26 |
| 0038 | [Integration tests run the app's code against the local Supabase stack](0038-integration-tests.md) | Accepted | 2026-12-30 |

Living records: ADR-0021 gains a line in every pull request that adds or upgrades a package, and
ADR-0014 lists every token lightness change made to pass the contrast test (A11Y-N-002). Both
are updated in place.

## Adding an ADR

1. Take the next free number (after the highest in the table) and name the file
   `NNNN-<short-slug>.md`.
2. Use the template in spec 20.4: a title line `# ADR-NNNN: Title`, then Status and Date, then
   Context, Decision, Consequences and Alternatives considered. Copy the layout of an existing
   ADR, such as [ADR-0021](0021-pinned-versions.md).
3. In Context, cite the spec sections and requirement IDs the decision rests on. In Consequences,
   include the costs and any free-tier limits it touches (ADR-0002).
4. Set the status to Proposed until the Owner approves it, then Accepted. A new dependency outside
   spec 3.3 always needs an ADR the Owner has approved (rule 0.4.5), and so does anything spec 0.5
   lists.
5. Add a row to the index above in the same pull request.
6. Never rewrite an accepted decision. Write a new ADR, and set the old one's status to
   "Superseded by ADR-NNNN" with a link.
7. Wrap lines at about 100 columns (Prettier doesn't format Markdown here) and use no em dashes.
