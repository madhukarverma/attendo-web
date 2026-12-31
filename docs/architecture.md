# Architecture

Spec section 4, kept current with what is built (15.8). The spec is the target; this page says
how far the code has got. Last updated: the end of Stage 2 (30 Dec 2026). Decisions behind each
choice are ADRs in `docs/adr/`.

## System overview (4.1)

```mermaid
flowchart LR
  subgraph Browser["Browser (PWA)"]
    UI["Next.js app<br/>React UI"] --> Q["TanStack Query<br/>shared data cache"]
    UI --> L["Dexie (IndexedDB)<br/>personal data + outbox"]
    SW["Service worker<br/>(Serwist)"]
  end
  subgraph Vercel["Vercel (bom1)"]
    PX["Proxy<br/>session, CSP nonce, redirects"]
    RSC["Server components<br/>and route handlers"]
    API["/api/internal/* jobs<br/>/api/ical/[file]<br/>/api/health"]
  end
  subgraph Supabase["Supabase (ap-south-1)"]
    AUTH["Auth"]
    PG["Postgres + RLS<br/>RPC functions"]
    CRON["pg_cron + pg_net"]
    ST["Storage"]
  end
  UI --> PX --> RSC
  L <-->|"sync_push / sync_pull RPC"| PG
  Q <-->|"supabase-js (RLS)"| PG
  UI --> AUTH
  RSC --> PG
  CRON -->|"every minute, secret header"| API
  API -->|"Web Push"| SW
  API --> PG
  GCal["Google Calendar<br/>or any calendar app"] -->|"subscribes"| API
```

What exists after Stage 2:

| Box | State |
|---|---|
| Next.js app | The public site (landing, help with its search, about, the privacy policy and terms from `docs/legal/`, a page per error code, 404 and 500, the SEO set: metadata, JSON-LD, sitemap, robots, manifest, `/llms.txt`, `/llms-full.txt`), the auth screens, welcome and onboarding, the app shell with the avatar's menu, Home (the greeting and the attendance card), Classes (marking today's classes or another day's in a list or by swiping, with undo; a page per subject; adding subjects) and Settings (appearance, account, academics); the other routes in 4.3 are placeholders. Fonts, strings, tokens, Sentry (loaded when the page is idle) |
| Proxy (`apps/web/src/proxy.ts`) | Built: refreshes the Supabase session, sets the CSP nonce on dynamic pages, sends signed-out visitors to sign-in, guards `/welcome` and `/onboarding`, blocks `/console` without a platform role and an `aal2` session (MFA enrolment comes in Stage 4, so no one can open it yet) |
| Route handlers | `/api/health` (queries the database), `/auth/callback` (Google sign-in), `/api/internal/{tick,daily,weekly}` (cron secret, placeholder jobs), `/api/ical/[file]` (404 until Stage 3) |
| Postgres | Five migrations: the base (enums, `profiles` with its sign-up trigger, `platform_roles`, `audit_log`, `feature_flags`, `job_runs`, `health()`), the college pack (institutions to courses, writable only by `is_pack_editor()`, with `set_academic_context` and `record_consent`), sync (`subjects`, `user_preferences`, `sync_push`, `sync_pull`, `complete_onboarding`), `attendance_marks` with its part of sync, and Stage 3's tables: `timetable_slots` and `personal_events` with theirs, which the device syncs since TG6 and the screens of TG7 and TG8 fill, and `ical_tokens` with `ical_feed()` for the calendar link; RLS on every table, 452 pgTAP assertions. The college pack seed is generated from `seed/` |
| Auth | Email and Google. The flows are server actions in `apps/web/src/features/auth` with Turnstile (sign-up, forgot password), the Upstash limits and the Pwned Passwords check in front |
| TanStack Query, Dexie, the sync RPCs | `packages/sync` runs in the tab that holds the sync lock (`apps/web/src/lib/sync/`; a tab still on an older release has its own); screens read through `useDeviceData`, write through `writeOnDevice`, and the running tab pushes 2 seconds after the last write; subjects, marks, weekly classes, the student's own events and preferences sync; a page opens only the signed-in student's data, and the engine talks to the server only with that student's session. A banner under the header says when changes need the student (SYNC-202, SYNC-204). What the queries of shared data hold is kept in the same device database until sign-out (ADR-0008): the student's term, their college's rules and their programme's terms (`useStudent` and `useSemesterMove`, in `features/academics`), and the college's events for that term (`features/calendar`) |
| Service worker, manifest | Built. The worker (`apps/web/src/sw/`), made by `next build`, keeps the build's files and the pages of the app that hold nothing of the student's but their ID, so Home, Classes and every subject open without a connection. The browser can install Attendo like an app, and a tab from before a release says that a new version is ready (ADR-0036) |
| pg_cron, pg_net, Web Push | Stage 5 (reminders) |
| Storage | Stage 8 (avatars) |
| Calendar feed | Stage 3 |

## Delivery (15.4, 15.5)

```mermaid
flowchart LR
  PR["Pull request<br/>to main"] --> CI["CI: ci, security,<br/>db, web, pr"]
  PR --> VP["Vercel preview<br/>(protected)"]
  VP -->|"repository_dispatch"| PV["preview.yml: headers,<br/>service worker, Lighthouse"]
  PV -->|"commit status"| PR
  CI --> M["Squash merge<br/>to main"]
  M --> VD["Vercel deploys main<br/>(staging)"]
  M --> DS["db-staging.yml:<br/>migrations to staging"]
  N["nightly.yml 02:00 IST"] -->|"checks"| M
  M -->|"the Owner starts"| R["release.yml: nightly checks,<br/>migrations, production branch"]
  R --> VR["Vercel deploys<br/>production"]
  K["keep-alive.yml<br/>every 3 days"] --> SB["Both Supabase<br/>projects"]
  B["attendo-backups (private)<br/>weekly"] -->|"calls backup-reusable.yml"| SB
```

| Environment | Web | Database | Today |
|---|---|---|---|
| Local | `pnpm dev` (http://localhost:3000) | `pnpm exec supabase start` (Docker) | Works |
| Preview | Vercel preview per PR, behind Vercel's protection | `attendo-staging` | Works; `preview.yml` checks the headers, the service worker's files and Lighthouse with the bypass secret |
| Staging | https://attendo-staging.vercel.app, a Vercel domain bound to `main`'s previews (ADR-0033) | `attendo-staging` | Works; `db-staging.yml` applies a merge's new migrations and seed |
| Production | Built from the `production` branch, which the Release workflow (Stage 1 TG15) moves | `attendo-prod` | Vercel's Production Branch is `production` since 17 Dec 2026 (ADR-0025), so a merge to `main` reaches only staging; `attendo-prod` has the migrations and the college pack since release 0.1.0 (23 Dec 2026) |

Required checks on `main`: `ci`, `security`, `db`, `web (build and smoke)`,
`pr (title, IDs, changeset)` and `preview (headers and Lighthouse)`. Linear history, no force
pushes, admins included. The preview check runs `main`'s copy of its steps; a change to those
steps proves itself through a manual run from its branch (`.github/workflows/preview.yml`).

## Repository layout (4.2)

```text
attendo-web/
  apps/web/           Next.js app: routes in src/app, proxy, lib (env, logger, errors, security,
                      Sentry, Supabase clients, sync wiring), server (health, internal jobs),
                      src/features/ (one folder per 4.5 module), e2e/ (Playwright)
  packages/core/      Pure domain logic: the Clock (14.3), dates in the college's zone, row IDs
                      (4.4.3), the 5.1 attendance rules with marking, undo and swiping, Home's
                      greeting, the mascots' moods, onboarding, password and name rules
  packages/db/        Database types generated from the migrations; Zod schemas of synced rows
  packages/sync/      The offline engine: Dexie, outbox, push and pull, sync chip, sign-out
  packages/ui/        Tokens, contrast maths, radius rule, motion registry, 9.6 components, Storybook
  packages/config/    ESLint (boundaries), Prettier, TypeScript base, test reporters
  supabase/           CLI config, migrations (forward-only), pgTAP tests, seed/ (generated SQL)
  scripts/            @attendo/scripts: CI checks and the keep-alive, each with node:test tests,
                      and the seed generator (CSV to supabase/seed/*.sql)
  tools/semgrep/      Semgrep rules and their test cases
  seed/               NIT Trichy CSV data (copied unchanged)
  docs/               Spec, ADRs, stages, runbooks, architecture, traceability
  .github/            Workflows, PR template, CODEOWNERS, Dependabot
```

Feature modules so far: `auth`, `onboarding`, `settings`, `academics`, `attendance` and
`public-site`; the rest arrive with their stages.

## Request path

1. The proxy runs on every page request. It refreshes the Supabase session cookie, makes a fresh
   CSP nonce for dynamic pages, and applies the redirect matrix in `src/lib/routing/access.ts`:
   signed-out visitors to `/sign-in?next=...` (only a relative `next`), users without consent to
   `/welcome`, users not onboarded to `/onboarding`, `/console` only with a platform role and an
   `aal2` session (SEC-S-005).
2. Every response carries the SEC-S-028 headers (`next.config.ts` for static ones, the proxy for
   the nonce policy).
3. The proxy is a convenience: every server action and RPC re-checks permissions (SEC-S-004).
4. Errors leave as `{ error: { code, message } }` only (SEC-S-025); Sentry gets them scrubbed
   (SEC-S-024); logs are JSON lines with a hashed user ID (OPS-N-002).
5. `/api/internal/*` accept only `POST` with the cron secret, compared in constant time
   (SEC-S-005); only `server/internal/**` may use the service-role key (SEC-S-011, Semgrep).

## Rules every stage follows

- **Feature boundaries (4.5):** each `features/<module>/` exposes only `index.ts`; features import
  `packages/*` and other features' `index.ts`; `packages/core` imports nothing but `zod`, `date-fns`
  and `uuid` (clarification a); `packages/ui` imports no feature; route files only compose features. ESLint's
  boundaries rules enforce it (`packages/config/eslint.js`).
- **Data access (4.6):** the browser talks to Postgres only through `supabase-js` with the user's
  session, under RLS. Multi-step writes and writes to other users' rows go through
  `SECURITY DEFINER` RPCs that check permissions first, set `search_path`, and have pgTAP tests.
  Every input crossing a trust boundary is checked with Zod on the client and again on the server
  (Zod in server actions, SQL checks in RPCs).
- **Offline-first sync (4.4, from Stage 1):** personal data lives in IndexedDB (Dexie) with an
  outbox; `sync_push` and `sync_pull` RPCs exchange rows by `sync_seq`; IDs are made on the device
  (`packages/core` row IDs).
- **Strings (4.7):** all copy in `apps/web/messages/en.json`, ICU messages, `Intl` in `en-IN`.
- **PWA (4.8, ADR-0036):** the service worker precaches the build's files and `/offline`; `/app`
  pages, by their address or a pressed link, are network first for 3 seconds, then a kept copy, for
  the pages whose HTML holds only the student's ID; public pages come from their copy at once and
  are refreshed behind it; `/api/*`, `/auth/*`, `/console/*` and Supabase requests never reach it.
  The copies go at sign-out and under another student's session. Each build is a release with copies
  of its own; a new one takes over when no page of an older one can be open, or at the student's
  "Reload". Where the browser has Background Sync, the worker has an open page sync once there is a
  connection.
- **Time:** code reads the time only through the `Clock` in `packages/core` (14.3).
