# Threat model (v3, Stage 2)

SEC-S-030: STRIDE for each module, written in Stage 0 and updated at the end of every stage. This
version covers in detail what exists after Stage 0 (the proxy, the headers, the health and internal
routes, the base schema, secrets, and CI/CD), Stage 1 (auth, onboarding and the college pack, sync,
the public site) and Stage 2 (attendance, and what a device keeps to work without a connection).
Each planned module has one row, which its stage expands into a full section. Mitigations name their
requirement IDs; where a test proves one, `docs/traceability.md` lists it.

STRIDE: **S**poofing, **T**ampering, **R**epudiation, **I**nformation disclosure, **D**enial of
service, **E**levation of privilege.

## What we protect

| Asset | Why it matters |
|---|---|
| Students' personal data: profile, attendance, marks, grades, tasks, friends | DPDP Act (spec 12); one batch of real students; never shared without a choice (PRV-P-009) |
| Sessions and accounts | A stolen session reads and changes everything the student owns |
| Staff powers (platform roles) | Moderators see users; admins grant roles and edit flags |
| Secrets (20.1): service-role key, `CRON_SECRET`, database URLs, VAPID private key, SMTP, Turnstile and Upstash secrets, Sentry auth token, `ICAL_TOKEN_PEPPER`, the Vercel bypass secret | Each bypasses RLS, a guard or a protection |
| The backup private key (offline, on the Owner's USB drive) | Decrypts every backup |
| Integrity of `main` and of the build | Whatever merges is deployed |
| Availability inside the free tiers | A paused or over-quota project takes the app down (OPS-N-006, OPS-N-007) |

## Who might attack

- An anonymous visitor or bot on the public site and the APIs.
- A signed-in student reaching for other students' data (IDOR), or for staff powers.
- Someone holding a stolen session, cookie or token.
- A malicious or compromised dependency, GitHub Action, or Dependabot update.
- A fork pull request trying to read CI or preview secrets.
- A compromised third party: Vercel, Supabase, GitHub, Sentry, Upstash, Cloudflare.
- Mistakes: a secret pasted into a log, a policy that is too wide, a migration that drops data.

## Trust boundaries

```mermaid
flowchart LR
  B["Browser<br/>(untrusted)"] -->|"HTTPS, cookies<br/>SameSite=Lax"| P["Vercel: proxy,<br/>pages, routes"]
  B -->|"anon key + user JWT,<br/>RLS decides"| SB["Supabase:<br/>Postgres, Auth"]
  P -->|"user session (RLS)"| SB
  P -->|"service role, only<br/>server/internal/**"| SB
  C["Scheduler (pg_cron,<br/>from Stage 5)"] -->|"x-cron-secret"| P
  GH["GitHub Actions"] -->|"DB URL secrets<br/>(environments)"| SB
  V["Vercel"] -->|"repository_dispatch"| GH
  GH -->|"bypass secret,<br/>team previews only"| P
  BK["attendo-backups<br/>(private)"] -->|"pg_dump, encrypted<br/>with age"| SB
```

1. Browser to Vercel: everything from the browser is untrusted, including the proxy's input.
2. Browser to Supabase directly: the anon (publishable) key is public by design (SEC-S-001); RLS
   is the only gate, so every table has it (SEC-S-003).
3. Vercel to Supabase as the user: RLS applies the same way.
4. Vercel to Supabase with the service role: only `apps/web/src/server/internal/**`, behind the
   cron secret (SEC-S-005, SEC-S-011).
5. GitHub Actions to Supabase and Vercel: secrets live in GitHub environments and secrets, never in
   the repository or the logs (SEC-S-001, SEC-S-027).

## Stage 0 surface in detail

### Proxy and page access (`apps/web/src/proxy.ts`, `src/lib/routing/access.ts`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| S | A forged or replayed session cookie opens `/app` | Supabase verifies the JWT on every refresh (`@supabase/ssr`); no custom JWT secrets (SEC-S-015) | Stage 1 E2E sign-in tests |
| T | An open redirect through `/sign-in?next=` | `next` must be a relative path with a single leading `/`, otherwise ignored | `safe-next.test.ts` |
| I | A private page or API answer cached for the wrong user | Private pages render per request (each carries a fresh nonce), so nothing caches them; API answers send `Cache-Control: no-store` | `api.spec.ts`, `errors.test.ts` |
| E | Reaching `/console` without staff rights | Platform role plus an `aal2` session; and the proxy is only a convenience: every action and RPC re-checks (SEC-S-004, SEC-S-005) | `access.test.ts`, `security.spec.ts` |
| E | Skipping consent or onboarding | Redirect matrix sends users without consent to `/welcome`, the rest to `/onboarding` | `access.test.ts` |

### Headers and browser hardening (`next.config.ts`, `src/lib/security/`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| T | Injected script (XSS) | React escaping only, `dangerouslySetInnerHTML` banned (SEC-S-009); CSP with a per-request nonce and `strict-dynamic` on dynamic pages, a fixed allow-list on static ones (SEC-S-028, ADR-0023) | `eslint.test.js`, `csp.test.ts`, `security.spec.ts` |
| T | Clickjacking, MIME sniffing, downgrade | `frame-ancestors 'none'`, `X-Content-Type-Options`, HSTS, `Referrer-Policy`, `Permissions-Policy` | `check-headers.mjs` grade A on each preview |
| I | Cross-origin reads | No wildcard CORS anywhere (SEC-S-017): every route but the calendar feed names the site's own origin, over the `*` Vercel's CDN would add, with no credentials, and the preview check fails on `*` | `security.spec.ts`, `check-headers.test.mjs` |
| I | Source code or stack traces in production | No browser source maps, no debug routes (SEC-S-026); error bodies carry only a code and a message (SEC-S-025) | `security.spec.ts`, `errors.test.ts` |

### Health and internal routes (`src/app/api/`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| S | Anyone calls `/api/internal/{tick,daily,weekly}` | `x-cron-secret`, 32 or more bytes, compared in constant time; refuses everything when the secret is missing or short (fail closed); `POST` only (SEC-S-005, SEC-S-010) | `guard.test.ts`, `job.test.ts`, `api.spec.ts` |
| R | A job runs and no one can tell | Each run writes `job_runs` (OPS-N-004, from Stage 5 when jobs do work); logs are JSON lines (OPS-N-002) | `job.test.ts`, `logger.test.ts` |
| I | `/api/health` leaks versions, hosts or secrets | Answers only `{ status, version, db, time }`; the database check calls `health()`, which reads nothing (OPS-N-003) | `health.test.ts`, `api.spec.ts` |
| D | Flooding `/api/health` or the internal routes | Vercel's platform limits; the internal routes refuse before any work; rate limits with Upstash arrive with the first form in Stage 1 (SEC-S-018). `/api/health` pings Upstash at most once an hour per server instance, so a flood can't spend the command quota the rate limits need | Accepted for Stage 0; the hourly cap: `health-redis.test.ts` |
| I | `/api/e2e/error` used to probe errors | A 404 unless the Playwright server sets `ATTENDO_E2E=on`, and always a 404 on Vercel (`VERCEL_ENV` set), so a misplaced flag can't spend the Sentry quota; even in tests the answer carries no stack trace (SEC-S-025) | `route.test.ts`, `api.spec.ts` |
| E | `/e2e/settings` shows the settings screens in the app shell without a session | The same gate (`src/lib/e2e.ts`): a 404 unless the Playwright server sets `ATTENDO_E2E=on`, always on Vercel. Even there it holds no data: the screens, made-up academics, and a sync engine for a made-up user that RLS gives nothing. The app shell's own checks run on the real pages with a seeded student (TG15) | `e2e/settings/page.test.tsx`, `settings.spec.ts` |
| I | The placeholders `/api/ical/[file]` and `/auth/callback` leak something before their stage | The feed answers a bodyless 404 with `no-store` until Stage 3; the callback only redirects to `/sign-in` until Stage 1 | `api.spec.ts` (feed) |

### Configuration and secrets

| | Threat | Mitigation | Proof |
|---|---|---|---|
| I | A secret committed or pasted into history | gitleaks in pre-commit and on the whole history in CI (SEC-S-001); `.env*` ignored except `.env.example` (SEC-S-002) | `ci.yml` `security` job |
| I | A server-only value reaches the browser bundle | `server-only` imports; the build runs with a unique dummy for every server variable and fails if one appears in `.next/static` (SEC-S-001) | `check-public-env-leak.test.mjs` |
| T | A wrong or missing variable makes the app run unsafely | Zod checks every variable at build and start-up; the app refuses to start (SEC-S-002) | `env-schema.test.ts` |
| I | Personal data in logs or Sentry | Sentry `beforeSend` drops bodies, cookies, headers, query strings, emails and IPs; logs carry only a hashed user ID (SEC-S-024, rule 0.4.10) | `scrub.test.ts`, `logger.test.ts` |

### Base schema (`supabase/migrations/20261211000000_base.sql`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| I | A table readable by everyone | Default privileges revoked; RLS on every table, a policy each, no `true` policy except the reviewed `feature_flags` read (SEC-S-003) | `000_rls_coverage.test.sql` |
| T | A student edits another profile, or their own protected columns | Own-row update policy plus a column-level grant (display name, avatar, sharing flags only) | `010_profiles.test.sql`, `050_role_matrix.test.sql` |
| E | A student grants themselves a platform role | `platform_roles` has no write grant; grants only through the Stage 4 RPC; `has_platform_role()` is the only role check | `020_platform_roles.test.sql`, `050_role_matrix.test.sql` |
| R | A staff action can't be traced, or its record is changed | `audit_log` is insert-only; admins and developers read it | `030_audit_log.test.sql` |
| E | A `SECURITY DEFINER` function hijacked through `search_path` | Every definer function sets `search_path`; anon may execute only `health()` and `ical_feed()`, which answers nothing without the hash of a student's calendar link | `000_rls_coverage.test.sql` |
| T | SQL injection | No string-built SQL, no `EXECUTE` with input (SEC-S-008). Two Owner-approved, marked exceptions (12 Dec 2026): the seed generator's statement lines in `scripts/seed/sql.ts` and `render.ts`, which run only on the repository's CSVs, quote every value and allowlist table and column names | Semgrep `tools/semgrep/sql.yml`, `scripts/seed/sql.test.ts` |

### CI/CD and the repository

| | Threat | Mitigation | Proof |
|---|---|---|---|
| T | Code reaches `main` without checks | Branch protection: PRs only, required checks, linear history, no force pushes, admins included (15.2) | STATUS, TG15 evidence |
| T | A hijacked dependency or Action | Exact pins (ADR-0021), Actions pinned by commit SHA, Dependabot with a 3-day cooldown, `pnpm audit` and OSV-Scanner (SEC-S-029), frozen lockfile | `ci.yml`, `nightly.yml` |
| I | A fork PR reads secrets | Fork PRs get no secrets; `preview.yml` runs `main`'s copy for Vercel's event and a manual run's own branch (write access only, never a Dependabot branch), and starts only for this team's preview address; Vercel asks before deploying a fork (never authorise one). Caveat: Lighthouse sends the bypass header with every request the page makes, to any host (see accepted risks) | `preview.yml` |
| T | A forged `repository_dispatch` marks a commit green | Only callers with write access (Vercel's app, collaborators) can send it; the URL and commit are validated; the check still runs for real | `preview.yml` |
| T | A pull request changes the preview checks that gate it | Vercel's event always runs `main`'s copy. A change to the checks proves itself through a manual run from its branch (write access only), and its diff is reviewed like any other (15.6) before the run | `preview.yml` |
| I | Backups readable by others | Encrypted with `age` before they touch disk; artifacts only in the private `attendo-backups` repo; the private key never touches CI (16.4, D3) | `backup-reusable.yml`, `docs/runbooks/restore.md` |
| D | Supabase pauses after 7 idle days; GitHub disables schedules after 60 days without commits | `keep-alive.yml` every 3 days (OPS-N-007); `docs/runbooks/supabase-paused.md` | `keep-alive.test.mjs` |
| T | A migration destroys data | Forward-only migrations, expand then contract, a backup before destructive ones; a hook blocks edits to merged migrations | `.claude/hooks/guard.mjs` |
| S | Known test passwords open an account on a real project | `pnpm seed:test-users` makes the 14.3 users only on the local stack or on staging's address, refuses production's (SEC-S-020), and wants a password of 12 or more characters; their `example.com` addresses reach no inbox. CI's password is a plain value for a stack that lives and dies with its job. Auth's admin API needs the service-role key, so this one script reads `SUPABASE_SERVICE_ROLE_KEY`: SEC-S-011's Semgrep rule excludes only this file (the Owner's exception, 17 Dec 2026). CI gives it the local stack's key, which opens nothing outside the job; a run against staging holds staging's key in that person's shell for the run (`docs/runbooks/rotate-secrets.md`) | `test-users.test.ts` |
| E | Production changed outside a release | Only `release.yml` holds production's database URL (environment `production`, protected branches only), starts from `main` only, needs `main`'s CI green and first runs the nightly checks on the commit (`nightly.yml`, which may only read contents and gets no secret); its token may write contents (the tag, the `production` branch, the GitHub Release) and read checks, nothing else. It is a dry run unless the Owner unticks it. Once production has users it asks `attendo-backups` for a backup and waits for it first (16.4), with a token that can only run that repository's workflows | `release.yml`, `release.test.mjs` |

### Third-party services

| Service | What it holds | Main risk | Mitigation |
|---|---|---|---|
| Supabase (ap-south-1) | All data, Auth | Account takeover, project paused | Owner's account with 2FA; RLS; keep-alive; weekly encrypted backups |
| Vercel (bom1) | The app, runtime secrets | Account takeover, leaked env | 2FA; env values set only in the dashboard; preview protection (SEC-S-019) |
| GitHub | Code, CI secrets | Account takeover, malicious workflow | 2FA; branch protection; pinned Actions |
| Sentry | Scrubbed errors | Personal data outside India | Scrubber and no replay (SEC-S-024, PRV-P-006) |
| Upstash, Cloudflare Turnstile | Rate-limit counters, bot checks (Stage 1) | Keys leaked | Server-only keys, rotation runbook |

## Stage 1 surface in detail

### Auth (`apps/web/src/features/auth/`, `src/server/`, `src/lib/supabase/`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| S | Credential stuffing, password guessing | Upstash limits per IP and email under keyed hashes (sign-in 5 in 10 minutes, AUTH-105; SEC-S-018; a repeated sign-up tries its password too, 3 an hour per email behind Turnstile), failing open after 1 second with Supabase's own limits behind them. The key is the environment's own Turnstile secret: a preview or production build with Cloudflare's published test secret fails (ADR-0033) | `rate-limit.test.ts`, `sign-in.test.ts`, `env-schema.test.ts` |
| S | Bots creating accounts, or filling an inbox with auth mail | Turnstile on sign-up and "Forgot password", checked on the server; anything but a clear pass fails closed (AUTH-108). Behind it, 60 sign-ups an hour per IP address (a class shares one, ADR-0034), and 3 an hour per email for sign-up, reset and resend alike (SEC-S-018). Direct calls to Supabase Auth meet only its own limits (accepted risks) | `turnstile.test.ts`, `sign-up.test.ts`, `password.test.ts`, `verification.test.ts` |
| S | Passwords known from breaches | The Pwned Passwords range check (D1): only 5 characters of the password's SHA-1 leave the server, padded (AUTH-104) | `pwned-passwords.test.ts`, `sign-up.test.ts` |
| I | An email and a password in the address, so in the browser's history and Vercel's request log, when a form is sent before its scripts load | Every form is the shared `Form`: React's inline script holds an early press until the form works, and a lint rule refuses a raw `<form>` (ADR-0035) | `form.test.tsx`, `auth.spec.ts`, `eslint.test.js` |
| I | Finding out who has an account | `/sign-up` says it (AUTH-110), the Owner's choice (ADR-0037), but only past Turnstile, 60 times an hour per IP address and 3 per email (SEC-S-018). Sign-in, reset and resend answer alike for every email, Supabase's mail limit included, and AUTH-101 never says which half was wrong (AUTH-F-008). Only the time in a browser's own sign-up cookie stays as it was when Supabase refuses a resend, which tells less than `/sign-up` | `sign-up.test.ts`, `password.test.ts`, `verification.test.ts`, `auth.spec.ts` |
| S | Signing up someone else's address first, to keep a password to the account they confirm later | Supabase keeps the first sign-up's password, so each sign-up carries a random mark, in the account and in a cookie of its browser, beside the time of the last mail asked for there. When the marks differ, or the account got a later mail than the browser knows of, a confirm link replaces that password at once with one nobody knows, which ends every other session, and the student chooses theirs (ADR-0037). Within a minute of the last mail no other goes out, so another password is refused, and every sign-up that the server refuses leaves a mark that no account has. A first mail that nobody asked for is an accepted risk below | `sign-up.test.ts`, `sign-up-mark.test.ts`, `callback.test.ts`, `verification.test.ts`, `journey-sign-up.spec.ts` |
| S | A genuine Attendo email made to carry a sender's own link, which would sign the student in to the sender's account | The links start at the project's Site URL, never at the redirect address that whoever asks for the email names (`supabase/CLAUDE.md`) | `journey-sign-up.spec.ts` (`mailpit.ts` takes only a link on `site_url`) |
| T | A reset or verification link used twice, or used up by a mail scanner | Links work once, for an hour (a Supabase setting, SEC-S-014); a reset signs other sessions out (SEC-S-015). A `HEAD` request, which some scanners send, leaves the link for the student | `callback.test.ts`, `password.test.ts`, `journey-sign-up.spec.ts` |
| T | An open redirect after sign-in | `next` must be a relative path with one leading `/` (`safeNextPath`), in the callback too | `safe-next.test.ts`, `callback.test.ts` |
| I | A script reading the session cookie | The cookies stay readable by the browser client (the Owner's choice, ADR-0029), `Secure` off localhost, `SameSite=Lax`, 30 days and written again on each refresh (D2); the nonce CSP covers signed-in pages; Turnstile is the only third-party script, on two pages (PERF-N-015) | `cookies.test.ts`, `proxy.test.ts`, `csp.test.ts`, `security.spec.ts` |
| R | Consent disputed later | `record_consent` stores the age confirmation, the time and the terms version once (AUTH-F-002, PRV-P-002) | `consent.test.ts`, `010_profiles.test.sql`, `060_academics.test.sql` |
| E | A suspended account signing in | Email sign-in signs it out again with AUTH-109 and the end date; the other ways in are an accepted risk below | `sign-in.test.ts` |

### Onboarding and the college pack (`features/onboarding/`, `features/academics/`, the pack tables)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| T | Tampered pack data | Pack tables are writable only through `is_pack_editor()` (a staff role in an `aal2` session, Stage 9 console) or by the seed SQL generated from the CSVs; students only read them | `060_academics.test.sql`, `070_seed.test.sql` |
| T, E | Another programme's term or course chosen, or a step skipped | `set_academic_context` and `complete_onboarding` (`SECURITY DEFINER`, `search_path` set) check the caller and every choice against the pack (SEC-S-004), and finishing needs a term with a live subject; the actions take only UUIDs through Zod (SEC-S-007) | `060_academics.test.sql`, `080_sync.test.sql`, `steps.test.ts` |
| E | Consent or onboarding skipped | The proxy sends a user without consent to `/welcome` and one not onboarded to `/onboarding`; the RPCs check again | `access.test.ts`, `060_academics.test.sql` |

### Sync and personal data (`packages/sync/`, `src/lib/sync/`, `sync_push`, `sync_pull`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| T, E | Writing another user's rows through a known row ID, or a forged outbox op | Personal tables are select-only for their owner under RLS, with no write grant, so `sync_push` is the only writer; it checks every row's owner, refuses another user's row ID or op ID (SEC-S-023) and checks new pack links against the caller's programme | `080_sync.test.sql`, `060_academics.test.sql` |
| T | Replayed ops, a clock set ahead to win every conflict | Op IDs are deduplicated; a time more than 5 minutes ahead is clamped to the server's | `080_sync.test.sql` |
| T | Values the database would refuse | Strict Zod schemas before a row is queued (SEC-S-007), then the tables' own checks | `local-write.test.ts`, `080_sync.test.sql` |
| D | Very large pushes or pulls | At most 100 ops a push and 500 rows a pull (SEC-S-018) | `080_sync.test.sql`, `push.test.ts` |
| I | Personal data left on a shared device | One device database per user; sign-out pushes first, warns about changes not synced, refused ones included (SYNC-205), then deletes that database (4.4.9), with one sign-out at a time on a page, and only once the site answers, so that a connection that is dead already can't leave the device empty and the session open; a page that another tab signs out never starts sync again | `db.test.ts`, `sign-out.test.ts`, `account-actions.test.tsx`, `own-session.test.ts`, `settings.spec.ts` |
| I, T | A page of one student open, or kept, after another signed in on the same browser | Before a page opens the device's data it compares its student with the session cookie's, and again whenever the tab comes back into view: another student's page loads again as theirs, and one that never had a session leaves for `/sign-in`. A push or pull needs the session of the database's own student (SYNC-202) | `own-session.test.ts`, `sync-provider.test.tsx`, `transport.test.ts`, `settings.spec.ts` |
| I | Rows passing between tabs | The Web Locks and the BroadcastChannels are same-origin and carry only the engine's state (what waits, how many, the last error code) and requests, never rows | `coordinate.test.ts` |

### Public site (`features/public-site/`, `src/app/(public)/`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| T | Defacement or a script injected through page content | Static pages built from `messages/en.json` and repository files only, no user content; React escaping; the one `dangerouslySetInnerHTML` is the JSON-LD block (SEC-S-009's reviewed exception), built in code | `structured-data.test.ts`, `eslint.test.js`, `security.spec.ts` |
| T | Unsafe links or markup in `docs/legal/` or the changelog | Both are read when the page is built, by a parser that accepts a small Markdown subset: links only to a page of this site, `https:` or `mailto:`; anything else, an em dash included, stops the build and names the line | `legal-document.test.ts`, `changelog.test.ts` |
| I | What a visitor types into help search | The search runs in the browser over the page's own text: nothing typed leaves the device | `help-search.test.ts`, `help-center.test.tsx` |

## Stage 2 surface in detail

### Attendance (`features/attendance/`, `packages/core/src/attendance/`, `attendance_marks`)

| | Threat | Mitigation | Proof |
|---|---|---|---|
| T | A mark that the student didn't make (rule 0.4.8) | Only their own tap, swipe or key makes, changes or clears one, in one place in the app; a sync brings what the same student did on another device. No job or trigger writes marks, and no role may write the table | `use-marking.test.tsx`, `mark-store.test.ts`, `090_attendance_marks.test.sql` |
| T, E | A mark on another student's subject, under a made-up ID, or under the ID of someone else's mark before they make it (whoever knows a student's and a subject's ID can work it out) | `sync_push` works out the ID itself, from the caller, the subject and the day, and the subject must be the caller's (SEC-S-023, the plan's D2) | `090_attendance_marks.test.sql` |
| T | A day that hasn't come, three classes in one mark, a double "No class" | The app offers no such mark; then the strict schema (SEC-S-007), `sync_push` (ATT-301: nothing later than tomorrow at the student's own college) and the table's own checks refuse it | `marking.test.ts`, `schemas.test.ts`, `090_attendance_marks.test.sql` |
| I | Reading another student's marks | Row-level security shows a mark to its student alone, not to staff either. Attendo's addresses name a day and a subject's ID, never a name or a mark | `090_attendance_marks.test.sql`, `050_role_matrix.test.sql` |

### What a device keeps (`src/sw/`, `src/lib/pwa/`, `src/lib/sync/shared-data.ts`, ADR-0036)

The rows on the device itself are under "Sync and personal data" above.

| | Threat | Mitigation | Proof |
|---|---|---|---|
| S, T | A service worker that isn't ours, or an old one that goes on answering | `next build` makes it from the repository. Browsers run a service worker only from a file of the site itself, never from a `blob:` address, which the CSP allows other workers, and they fetch it from the site, never from their HTTP cache. It takes over at the student's "Reload", or once no page of the older one can be open; each release has copies of its own and drops the older ones | `new-release.test.ts`, `copies.test.ts`, `offline.spec.ts` |
| I | Personal data in the copies of pages | The worker keeps a page of the app only if it is on a list: those hold nothing of the student's but their ID. It fetches each itself, at the page's plain address. `/api`, `/auth`, `/console` and Supabase never pass through it (4.8) | `kept-pages.test.ts`, `requests.test.ts`, `offline.spec.ts` (reads every copy) |
| I | The next student on the browser sees the last one's pages, name or marks | The copies are marked as one student's. They go at sign-out, before the session ends. After a session that ended by itself they go once another student has a page open, and a copy that comes up in that student's session deletes them all and loads again, as theirs. Without a student's mark the worker keeps no page of the app. The student's name, term and college rules are kept in their own device database and go with it (4.4.9) | `forget-pages.test.ts`, `open-offline.test.ts`, `own-session.test.ts`, `shared-data.test.ts`, `offline.spec.ts` |
| S, E | The worker acting for a student while no page is open | It has no session and never calls Supabase: Background Sync only has an open page sync, as it would anyway | `open-pages.test.ts`, `background-sync.test.tsx`, `offline.spec.ts` |
| I, D | A one-time link from an email used up or kept by the worker | It leaves `/auth` alone, and requests nothing ahead of the browser (no navigation preload) | `requests.test.ts` |
| D | A worker that breaks the site where it is installed, which no reload cures | The app's pages ask the network first; a preview and a release are asked for every file the worker needs; a worker that deletes every copy and removes itself is part of each build (`docs/runbooks/incident.md`), tried on Vercel on 28 Dec 2026 | `check-service-worker.test.mjs`, `offline.spec.ts` |

## Planned modules (one row each until their stage)

| Module (stage) | Main threats | Planned mitigations |
|---|---|---|
| Timetable, calendar feed (3) | Guessable or leaked feed tokens | HMAC-hashed tokens with a pepper, revocable, rate-limited, `GET` without credentials (SEC-S-017). In the database since TG4: a session can write its student's hash but not read it back (`110_ical_feed.test.sql`). Whoever steals a session can still put a hash of their own there, and that link outlives the session: Settings shows since when there is a link (TG11) |
| Class groups (4) | Join-code brute force, rep abuse, harassment in announcements | Rate limits, rep limits, moderation and reports, links rendered as text (SEC-S-009) |
| Console and staff (4, 9) | Staff account takeover, privilege escalation | TOTP MFA and `aal2`, 12-hour idle expiry (SEC-S-006), grants audited, no default credentials (SEC-S-020) |
| Notifications, push (5) | Push to attacker endpoints, spam | Push-host allow-list (SEC-S-013), opt-in per type (rule 0.4.9), cron secret |
| Tasks, focus, syllabus (6) | IDOR | Owner-only RLS, pgTAP per table |
| Grades, insights, PDF (7) | Grades leaked to friends or teachers | Never shared by default (PRV-P-009), k-anonymity for teacher aggregates (GRP-P-001) |
| Friends (8) | Stalking through friend codes, request spam | Request limits, sharing toggles, blocking |
| Data export, import, deletion (8) | Formula injection, malicious import files, incomplete deletion | CSV escaping (SEC-S-016), Zod on import, deletion job with purge checks |
| Avatars (8) | Malicious files, path traversal in Storage | Images only by magic bytes, re-encoded, 1 MB, `avatars/{uid}/*` policies (SEC-S-012) |
| Feedback (8) | Spam, personal data in free text | Rate limits, contact field hidden from developers |
| Settings (3, 5, 6, 8, 9) | Changing another user's settings, unsafe values in synced settings | Owner-only RLS on settings rows; Zod on every value before it is stored or applied |

## Accepted risks (Stage 0)

- The repository is public (required for free branch protection): code and workflow files are
  readable, so nothing secret may live in them, and artifacts of public runs are downloadable.
  Backups therefore run only from the private `attendo-backups` repository.
- No rate limits yet: the only open endpoints are `/api/health` and placeholder pages.
- Sentry and Upstash may store technical data outside India (PRV-P-006); never personal data.
- In the preview check's Lighthouse run the bypass header goes with every request the previewed page
  makes, to any host (Chrome's extra headers can't be limited to one; the check's own scripts send
  it to the preview alone). Today the public pages request only their own origin and Lighthouse
  blocks Sentry's hosts; when `/sign-in` loads Turnstile (Stage 1), switch to Vercel's bypass cookie
  or block that host (STATUS open issues).
- A manual preview run uses its own branch's steps and scripts with the bypass secret, so that a
  change to the checks can prove itself on its own preview (17 Dec 2026). Only write access can
  start one, and write access could already read the secret from a workflow of its own; the job
  refuses Dependabot branches, whose code comes from outside. It checks only the branch name, so
  start a manual run only from a branch whose code has been reviewed.
- One Owner account holds every service: losing its 2FA device would lock the project out.
  Recovery codes must be stored offline (`docs/runbooks/rotate-secrets.md`).
- Dependabot can't fix 3 advisories below high (minimatch) deep in dev tooling; none ships to the
  browser. Two high ones in Storybook's builder (`domutils`) are lifted by pnpm `overrides` since
  #73 (ADR-0021; STATUS open issues).

## Accepted risks (Stage 1)

- D2's limit: the session cookies end after 30 idle days, but a refresh token copied off a device
  stays valid until "Sign out everywhere" (Supabase's inactivity timeout is a paid feature).
- The session cookies are readable by scripts on the site's pages (ADR-0029): signed-in pages carry
  the nonce CSP, and pre-rendered public pages, which allow inline scripts, hold no user content
  and no third-party script.
- The rate limits fail open when Upstash doesn't answer within 1 second (Supabase's own limits
  stay behind them), and the breach check lets a password through when Pwned Passwords doesn't
  answer within 2 seconds; both log a counter.
- Turnstile and the Upstash limits guard the site's own forms. A script can also call Supabase Auth
  directly with the publishable key, and see from the answer to a sign-up whether the address has
  an account (ADR-0037). Only Supabase's limits hold there: 100 emails an hour for the whole
  project, and per IP address and 5 minutes 150 sign-ups, resets and resends (30 until 23 Dec 2026)
  and 600 sign-ins and token refreshes (150 until then), raised because every student's request
  comes from Vercel's addresses. One address could use up an hour's emails in under 4 minutes, and
  new students would get none meanwhile. Supabase's own CAPTCHA check would close this, but sign-in
  and "Resend email" would need the widget too (STATUS open issues). The 60 sign-ups an hour that
  one address may make on the site (ADR-0034) add little to it.
- The link in an auth email is enough on its own, in any browser, until it is used or an hour
  passes: whoever reads the mail can use it, as with any emailed link. A mail scanner that opens
  links uses it up too, and the student has to ask for another. Someone could also send a student,
  in a message of their own, the link of a sign-up they made, so that the student lands in that
  account; Settings › Account names the address signed in.
- Whoever signs up an address that isn't theirs chooses the password of an account that only the
  inbox's reader can confirm. The mail says to ignore it unless you signed up. A reader who opens
  the link all the same has an account with that stranger's password, until they set their own
  ("Forgot password", which AUTH-110 also points to). Asking for the password after a link in any
  other browser would close it, at one more step for every student whose mail app opens links by
  itself (ADR-0037).
- Only email sign-in reads `suspended_until` (AUTH-109). Google sign-in, an email link and a
  session already open don't. Nothing can suspend an account before the console's reports and
  users pages (CON-F-002, CON-F-004), and that stage closes the gap in the callback and the proxy.

## Accepted risks (Stage 2)

- Only signing out deletes what a device holds (4.4.9). Whoever has a student's unlocked phone sees
  their marks there, without a connection too, and in a browser whose session ended by itself
  someone with its developer tools still can: the device's database isn't encrypted, as in most
  installed apps. "Sign out everywhere" ends the sessions, but can't reach what a lost phone holds.
- A kept page opens each time with the CSP nonce that it was sent with (SEC-S-028). Only a script
  that already runs on the site could read it from there.
- A fix reaches a page that is open only at its "Reload" or the next opening, and a public page can
  show its older copy once more. The app's own pages ask the network first, for 3 seconds.
- `sync_push` takes a mark for tomorrow, for midnight and clocks that are a little off, and one on
  an archived subject, which another device may have archived meanwhile (D2). Only the student's own
  numbers can change by it.

## Review log

| Date | Stage | Change |
|---|---|---|
| 12 Dec 2026 | 0 | v1: Stage 0 surface in detail, one row per planned module (TG18 review: placeholders, settings, service worker, preview header caveat) |
| 12 Dec 2026 | 1 | TG4 and TG3: pack tables writable only by `is_pack_editor()` (staff role plus `aal2`); the seed generator's two statement lines carry an Owner-approved Semgrep exception for SEC-S-008, with values quoted and identifiers allowlisted (`scripts/seed/sql.test.ts`) |
| 12 Dec 2026 | 1 | TG5: sync tables and RPCs, `sync_push` the only writer of personal tables (`080_sync.test.sql`), `purge_sync_applied_ops` for the service role only |
| 12 Dec 2026 | 1 | TG7: auth server actions; Upstash and Turnstile secrets are now read (server only, required); outside calls go to two fixed URLs (Cloudflare siteverify, Pwned Passwords range); rate-limit keys are HMACs; `HttpOnly` cookies are an open Owner question (clarification n) |
| 12 Dec 2026 | 1 | TG9 (added after its merge): the UI kit adds no data path; sonner's injected stylesheet is the only third-party style |
| 12 Dec 2026 | 1 | The Owner kept the session cookies readable (ADR-0029): no third-party script on signed-in pages, and a new script source needs a review here |
| 12 Dec 2026 | 1 | TG8: the auth screens. One new script source, Turnstile on two pages (already in the CSP); the sign-up email kept in sessionStorage for one tab; the Supabase browser client loads only for Google sign-in; jsdom joins as a test-only package (ADR-0030) |
| 12 Dec 2026 | 1 | TG10: the app shell. The sync engine runs in the browser with the user's session (RLS decides, 4.6); its Web Lock and BroadcastChannel are same-origin and carry only the chip's state and sync requests, never rows; each user has their own device database. `/e2e/shell` (Playwright only) is gated like `/api/e2e/error`. No new script source or secret |
| 13 Dec 2026 | 1 | TG11: onboarding. Steps 1 and 2 call `set_academic_context` and the finish `complete_onboarding` through the student's own session; the database checks every choice and the caller (SEC-S-004), and the actions take only UUIDs (anything else is SYS-900 before a call). Subjects go through the sync engine like every personal write (4.4.4), with the rows' `user_id` checked by `sync_push`. Unsaved ticks stay in `sessionStorage` (course ids and names the student typed, this tab only). No new secret, script source or table |
| 13 Dec 2026 | 1 | TG12 part 1: Settings › Appearance and Account. One new inline script, the pre-paint script, only on pages that render per request and carrying the request's nonce (SEC-S-028); its text is a constant, rendered as text with none of `< > & " '` (no raw HTML, SEC-S-009), and it only copies `light`, `dark`, `apple` or `none` from localStorage onto `<html>`. localStorage holds the theme and motion choice (no personal data). Sign-out runs a final push, warns about unsynced changes (SYNC-205), tells the user's other tabs over the same-origin BroadcastChannel to stop syncing and load `/sign-in`, deletes the device database while holding the sync Web Lock (so no engine still has it open to recreate it), then the server ends the session, the copy and the tab's sessionStorage are cleared and the page reloads `/sign-in`; if the server can't, sync starts again. `/e2e/settings` (Playwright only) is gated like `/e2e/shell`. No new secret or table |
| 13 Dec 2026 | 1 | TG12 part 2: Settings › Academics. The college, programme and semester change only through `set_academic_context` (SECURITY DEFINER, checks the caller and every choice against the pack, SEC-S-004), called by two new server actions that re-check the input with the strict Zod schemas first (SEC-S-007) and send a session that ended to sign-in with a fixed same-site path. The page reads through RLS as the student; a college is only saved when it differs, since saving one alone clears the programme and term. Subjects are written to the device database through the sync engine (the strict row schema, then `sync_push`'s own checks) and read back from it; nothing new reaches the server except through those. Codes and names stay on the device and in the user's own rows; nothing is logged or sent to Sentry but error codes. `/e2e/settings?section=academics` (Playwright only) uses made-up data and is gated like `/e2e/shell`. No new secret, table or RPC |
| 13 Dec 2026 | 1 | TG13 part 1: the landing page and the SEO set. Public pages stay static with no new script; the one `dangerouslySetInnerHTML` is the JSON-LD block (SEC-S-009's reviewed exception), built in code from en.json and the site address, never from input, with every `<` escaped so it can't close its element (a data block, outside the CSP). robots.txt closes `/app`, `/console`, `/api`, `/e2e` and the auth flows to crawlers (not an access control: the proxy and RLS still decide). The public 500 sends the error to Sentry through the existing scrubber with code SYS-500 and shows no details. `SITE_URL` comes from `NEXT_PUBLIC_SITE_URL` or Vercel's production host, never from a request header, so canonical links can't be pointed elsewhere. |
| 17 Dec 2026 | 1 | The preview check passes again: Vercel's toolbar is Off for pre-production deployments, and Lighthouse has Vercel keep the bypass in a cookie for the preview's host, which its own robots.txt fetch needs (it sends no extra headers), so the header caveat above stays as it is. A manual run uses its own branch's copy, never a Dependabot branch's (accepted risks). The failure summary prints audit IDs, titles and a few item fields, never a report's settings or headers. No new secret or host |
| 17 Dec 2026 | 1 | TG13 part 2: `/help`, `/about`, `/llms-full.txt` and a page per error code. The help search runs in the browser over the page's own text: nothing typed leaves the device or reaches a log. The FAQPage JSON-LD goes through the same escaped `JsonLd`, from en.json only. Error-code pages are built at build time from en.json's codes (`dynamicParams` off), so an address can't put its own text on the page; any other code is a 404. |
| 17 Dec 2026 | 1 | TG14: `/privacy` and `/terms` render `docs/legal/` at build time. The files come only from the repository, and the parser still refuses anything outside its small Markdown subset: links may go only to a page of this site (never `//host`), `https:` or `mailto:`, and React renders text, never HTML. No new script, input or data path |
| 17 Dec 2026 | 1 | TG15: the Release workflow (row above). Staging and production migrate through one shared action, so both apply the same steps. CI needs no Supabase access token (an account-wide key): the CLI reaches each database with its connection string alone, so none is stored. The backup token is new: fine-grained, `attendo-backups` only, Actions read and write, in the `production` environment |
| 17 Dec 2026 | 1 | TG15 part 2: the journeys sign in to a local Supabase in CI (`.github/actions/local-supabase`), with the 14.3 test users (row above); the stack holds only the seed and made-up users and ends with its job. `/e2e/shell` is gone: the shell's checks run on the real pages as a seeded student. Sign-in and the password reset now pick the landing page with the proxy's own rules (`landingFor`), reading the student's own profile through RLS: a server action's redirect showed the page the proxy redirected to under the address the action named. No new secret, host or table; one new reader of the service-role key, the test-user script (row above) |
| 18 Dec 2026 | 1 | TG15 part 3: the nightly Lighthouse job measures `/app` with a seeded student's session on the job's own local stack (row above): the session's cookies reach Chrome over the DevTools protocol, never Lighthouse's settings, so the reports the job keeps hold no session, and the script prints only addresses (a storage state it can't read is named, never quoted). The Release workflow's step 7 now runs a browser against production under the `production` environment: it only loads the public pages, skips the setup project and signs no one in, so production needs no test users (SEC-S-020) and the step holds no secret. No new secret, host or table |
| 18 Dec 2026 | 1 | SEC-S-017: Vercel's CDN answered pre-rendered pages and static files with `Access-Control-Allow-Origin: *`. `next.config.ts` now names the site's own origin (`SITE_URL`, production's on a preview) on every route but the calendar feed, which replaces it; for the API that means same-origin only, and the feed can answer any origin itself in Stage 3. No credentials are allowed anywhere. `scripts/check-headers.mjs` fails on `*` on the two pages, a file and the 404 page (also under `/api/`), so the preview check catches its return. No new secret, host or table |
| 18 Dec 2026 | 1 | TG16: v2. Auth, onboarding and the college pack, sync and the public site get their STRIDE tables with proof (their planned rows are gone), and Stage 1's accepted risks: D2's limit, the readable cookies, the limits that fail open, and suspension read only at email sign-in until the console can suspend. `/changelog` renders `apps/web/CHANGELOG.md` at build time under the legal pages' parser rules |
| 23 Dec 2026 | 1 | TG16 part 2: staging is `attendo-staging.vercel.app`, with a Turnstile widget of its own (ADR-0033). From 18 Dec previews used Cloudflare's always-pass test keys so that staging could take sign-ups, but `TURNSTILE_SECRET_KEY` also keys the rate-limit hashes, so staging's IP and email keys could be reversed. The new widget's secret is private, and production's stays out of preview builds. pnpm overrides lift two high `domutils` advisories in Storybook's builder (#73). No new host (the widget loads from `challenges.cloudflare.com`, already in the CSP), table or data path |
| 23 Dec 2026 | 1 | The UAT's email fixes: both auth emails are Attendo's own (`supabase/templates/`, set by hand in the hosted projects). Their links go to `/auth/callback` with a token hash, which the callback already took, instead of Supabase's PKCE link, so they work in any browser for their hour (accepted risks above). They start at the Site URL: the first version began at the redirect address a request names, which let a sender put a token of their own into a genuine email (found in review). The emails show the address they went to and no other text from a user, load nothing and carry no tracking. Sign-up allows 60 an hour per IP address, not 3, and gets a limit per email (ADR-0034, accepted risks above). In Supabase Auth, both projects now have "Secure password change" on, and production returns only to its own address. No new secret, host or table |
| 23 Dec 2026 | 1 | `env-schema.ts` refuses Cloudflare's published test secrets when `VERCEL_ENV` is `preview` or `production`, so ADR-0033's rule no longer rests on memory. The page checks now fail on anything the CSP blocks, also when the code catches it and the console stays empty. That found one case: Zod tried `new Function` on every page that reads a synced row, and `packages/db` now turns that parser off (`jitless`). No new secret, host or table |
| 24 Dec 2026 | 1 | Forms before their scripts load (ADR-0035). In release 0.1.0 a form sent that early went out as a GET, with the email and password in the address (new row above); production had no accounts yet, so nobody's were. The held press adds one inline script, React's own, with the request's nonce. No new secret, host or table |
| 24 Dec 2026 | 2 | TG5: shared data (the student's name, term and college rules, from TG7 on) is kept in the student's own device database, opened only for the signed-in student and deleted at sign-out with the rest, as the privacy policy says. The SYNC-202 banner's "Sign in" goes to `/sign-in` with the page's own path, through `safeNextPath`. No new secret, host or table |
| 26 Dec 2026 | 2 | `/sign-up` says when an email has an account (AUTH-110), as the Owner asked (ADR-0037; the rows and accepted risks above). An older password no longer outlives a confirm link that may be a later sign-up's: a random mark goes with each sign-up, into the account's own metadata and, beside the time of the last mail asked for, into one new cookie, `attendo-sign-up` (`HttpOnly`, `Lax`, `Secure` off localhost, gone a day after the last try or mail), which says nothing about the student. `/auth/callback` answers `HEAD` itself, because Next.js would run `GET` for it and use the link up. No new secret, host or table |
| 28 Dec 2026 | 2 | TG11: the service worker (row above, ADR-0036). It is built from the repository into `public/sw.js`, answers only page openings of this origin, and the CSP already allowed workers from `'self'`. Pages and worker talk by same-origin messages: addresses, of which it fetches only those on its own list, the names of the build's files, and "sync now", which says nothing about the student. Background Sync wakes the worker, which has no session and never calls Supabase; a page that is open does. New for building only: `@serwist/cli` and `esbuild`. No new secret, host or table |
| 30 Dec 2026 | 2 | TG14: v3. Attendance and what a device keeps get their STRIDE tables with proof (their planned rows are gone), and Stage 2's accepted risks. Since the last line: requests to Supabase end after 30 seconds, and signing out first asks the site for a small file and stops where nothing answers, so a dead connection can't leave the device empty and the session open (TG12). The landing page's pictures are files of the repository, made from a seeded student's made-up marks, and `sharp`, which compresses them, was in the lockfile already, with Next.js (TG13). `html-minifier-terser`, which only Storybook's builder brought, has two high advisories without a fix since today and is left out by a pnpm override (ADR-0021). No new secret, host or table |
