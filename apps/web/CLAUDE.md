# apps/web

The Next.js 16 app (App Router, Turbopack, React 19 with the React Compiler). The auth screens
are real since Stage 1 TG8, the app shell with its tabs since TG10 (each tab an h1 and a 9.12
empty state until its feature arrives), onboarding and Settings since TG11 and TG12, and the
public site since TG13 (landing, Help, About, the error-code pages, 404 and 500), and `/privacy`
and `/terms` since TG14 (from the root's docs/legal), `/changelog` since TG16 (from this folder's
CHANGELOG.md); the other routes in spec 4.3 (`/offline`, the console) are still placeholders: one
h1 and a "coming soon" line.

| File or folder | What's inside | Open it when |
|---|---|---|
| `src/app/layout.tsx` | Root layout: `lang="en-IN"`, Bricolage Grotesque (`--font-bricolage`), the skip link, title template | Fonts, `<html>` attributes, site-wide metadata |
| `src/app/globals.css` | Tailwind 4 entry, design tokens, theme and UI kit styles (`@attendo/ui/components.css`, which layers itself), the skip link | Global styles |
| `src/app/(public)/` | `/` (the landing page), `/about`, `/privacy`, `/terms`, `/help`, `/help/errors/[code]`, `/changelog`, `/offline`; `layout.tsx` (header, footer, the error view's words) and `error.tsx` (the 500, SYS-500) | Public pages (PUB) |
| `src/app/(auth)/` | Sign-in screens, `/welcome`, `/onboarding` and the `/auth/callback` route handler | Auth or onboarding (Stage 1) |
| `src/app/app/` | The app shell (`layout.tsx`) and every `/app/*` page; `_components/` holds the shell (`_components/app-shell.tsx`: navigation, header, sync chip, the 120 ms tab fade), its copy (`_components/shell-copy-server.ts`), the 9.12 placeholder for each tab (`_components/soon-page.tsx`) and Home's one-time welcome card | Student features (Stages 2 to 9), the shell |
| `src/app/console/` | The staff console, never indexed | Console (Stages 4 and 9) |
| `src/app/e2e/` | `settings/page.tsx`: the settings screens in the shell for `e2e/settings.spec.ts` and `e2e/academics.spec.ts`, run as a made-up student with no session (`settings/e2e-user.ts`; Academics with made-up data, `settings/academics-data.ts`), so the screens' device-only states can be checked; a 404 unless Playwright's server sets `ATTENDO_E2E=on`, always on Vercel (`src/lib/e2e.ts`). The real pages run in the journeys with a seeded student | Settings' browser checks on the device |
| `src/app/not-found.tsx` | The 404 page for every unknown path | 404 copy or layout |
| `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/manifest.ts`, `src/app/llms.txt/route.ts`, `src/app/llms-full.txt/route.ts`, `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png`, `public/` | The crawler files and the manifest (PUB-N-006 to PUB-N-008); the icons and `public/og/` share images, drawn by the root's brand-images script (never edit them by hand); `src/app/seo-files.test.ts` proves the three files | Search engines, icons, a page's share image |
| `src/app/_components/` | `placeholder.tsx`, the shared placeholder page (replace a route's two lines when its feature arrives); `sentry-loader.tsx`, which starts browser error reporting once the page is idle (ADR-0027) | Replacing a placeholder, browser Sentry |
| `src/lib/forms/` | `form.tsx`: `Form`, which every form uses (a lint rule refuses a raw `<form>`): a press before the page's scripts load waits for them, and nothing typed reaches the address; `use-early-input.ts`: keeps what was typed or ticked by then, also for fields outside a form, such as the help search (ADR-0035) | Adding a form, or a field that works on its own |
| `src/lib/i18n/` | next-intl request config (one locale, `en-IN`, time zone Asia/Kolkata) and typed message keys | Adding a locale setting or message typing |
| `messages/en.json` | Every user-facing string, keyed by feature (spec 4.7). No em dashes | Any copy change |
| `src/proxy.ts` | The proxy (4.3): session refresh, the content security policy, redirects to sign-in, welcome and onboarding, the console block | Who may open a page, headers per request |
| `src/lib/routing/access.ts`, `src/lib/routing/welcome.ts`, `src/lib/redirect-error.ts` | Which rule each path follows and the redirect matrix, as pure functions; the welcome card's parameter and `welcomePath()`, shared with onboarding; `isRedirectError`, which the auth and onboarding forms use to leave a server action's redirect alone | Adding a private route or changing a redirect |
| `src/lib/sync/` | `sync-provider.tsx` (TanStack Query client, the sync chip's context, `useDeviceSync()`: ask for a sync after a save, leave and rejoin for sign-out), `coordinate.ts` (one tab runs the engine under a Web Lock; the others follow its chip over a BroadcastChannel and ask it to sync on their own focus, return to view, `online` and every minute; a tab that signs out tells the others to stop), `engine-runner.ts` (starts `@attendo/sync` with the browser client; its own chunk), `device-write.ts` (`openDevice` and `closeDevice`, the one place a sync engine over the device database is built and ended, and `writeOnDevice`, a screen's write: one at a time, through an engine that stops at once, so the running tab pushes) | Anything about when or where sync runs in the browser |
| `src/lib/appearance/` | The theme and motion on this device (SET-F-010, SET-F-030): `appearance.ts` (the localStorage copy, what a preferences row gives, the `<html>` attributes, the pre-paint script's text), `prepaint-script.tsx` (the script with the request's nonce, in the app and auth layouts), `use-appearance.ts`, `use-reduced-motion.ts`, `watch-preferences.ts` (follows the `user_preferences` row) and `device-preferences.ts` (saves it), each a chunk of its own | Theme, motion mode, the first paint |
| `src/lib/security/` | `csp.ts` (nonce and static policies, ADR-0023), `headers.ts` (the other SEC-S-028 headers, and SEC-S-017's rule: every route but the calendar feed names the site's own origin, over the `*` Vercel's CDN would add), `safe-next.ts` (no open redirects) | Allowing a new outside host, any header |
| `src/lib/env-schema.ts`, `src/lib/env.ts`, `src/lib/public-env.ts`, `src/lib/browser-env.ts` | Zod schemas for every 20.1 name and Vercel's own variables; `serverEnv` (`server-only`) and `publicEnv` read them; `browserEnv` reads the five public values of the browser's Supabase and Sentry clients without Zod | Reading or adding an env var |
| `src/instrumentation.ts` | Checks the environment once when a server starts (SEC-S-002), then starts Sentry; `onRequestError` sends every uncaught request error to it | Start-up checks, server Sentry |
| `src/lib/sentry/` | Sentry (OPS-N-001, SEC-S-024, ADR-0027): `options.ts` (shared settings, `beforeSend` tags `SYS-900`), `scrub.ts` (drops bodies, cookies, headers, query strings, emails, IP), `server.ts`, `client.ts` (the lazy bare browser client), `report.ts` (`reportError(error, code)`) | Reporting an error, anything sent to Sentry |
| `src/lib/errors.ts` | `ERROR_CODES` and `isErrorCode` (the codes in use, from en.json; the help pages list them), `errorResponse(code, status)` and `NO_STORE`: an error body is `{ error: { code, message } }` from `errors.<CODE>` in `messages/en.json`, nothing else (SEC-S-025) | Any error response from a route handler |
| `src/lib/logger.ts` | JSON log lines (OPS-N-002): route, code, duration, hashed user ID, counts; no free text | Logging anything on the server |
| `src/app/api/` | Route handlers: `health` (OPS-N-003), `internal/{tick,daily,weekly}` (guarded jobs, POST only), `ical/[file]` (404 until Stage 3), `e2e/error` (throws for the SEC-S-025 end-to-end check; a 404 unless Playwright's server sets `ATTENDO_E2E=on`, checked by `src/lib/e2e.ts`) | Adding or changing an API route |
| `src/server/` | Server-only code: `health.ts`, `health-db.ts` and `health-redis.ts` (the health answer, its database ping and the Upstash PING that keeps the free database in use), `internal/guard.ts` (the cron secret, SEC-S-005) and `internal/job.ts` (`internalJob`, the wrapper every internal route uses); `rate-limit.ts` (the SEC-S-018 windows, hashed keys, fail open), `turnstile.ts` (fails closed), `pwned-passwords.ts` (the D1 range check), `request-info.ts` (IP address, site origin) and `services.ts` (the only file that builds them from `serverEnv`) | Health, an internal job, a rate limit or bot check |
| `src/features/` | Feature modules (4.5, and the features rule in the root's .claude/rules): `auth/schemas.ts` (Zod mini schemas, shared by the forms and the actions), `auth/server/` (one pure function per action taking `AuthDeps` from `auth/server/deps.ts`; `auth/server/actions.ts` the server actions; `auth/server/callback.ts` for the /auth/callback route), `auth/components/` (a server screen per page, such as `auth/components/sign-in-screen.tsx`, that resolves its copy with `auth/components/copy-server.tsx` and hands it to a client form; `auth/components/turnstile.tsx`, `auth/components/google-button.tsx`, `auth/components/password-field.tsx` with the meter, `auth/components/email-field.tsx` and `auth/components/name-field.tsx`, which check `auth/email-pattern.ts` and the name rule as the student types), `auth/hooks/use-auth-submit.ts` (runs a form's submit, loads the schemas after the page) and `auth/index.ts`, the module's only entry; `onboarding/` (8.2): `onboarding/queries.ts` (the step from what is saved, each step's lists, through RLS), `onboarding/server/steps.ts` and `onboarding/server/actions.ts` (`set_academic_context`, `complete_onboarding`), `onboarding/schemas.ts` (Zod mini, shared by the steps and the actions, loaded after the page), `onboarding/subject-store.ts` (step 3 saves through the sync engine and waits for the push; its own chunk), `onboarding/subject-row.ts` (a draft as a subject row, which academics reuses), `onboarding/components/onboarding-flow.tsx` with a component per step (step 3 a chunk of its own, for the budget) and `onboarding/components/use-step.ts` (a step's save, busy while the page reloads), `onboarding/components/loading-view.tsx` (the skeleton after 150 ms and the 10-second note, delayed by the `.reveal-after-*` classes in `src/app/globals.css`), and `onboarding/index.ts`; `settings/` (8.12): `settings/sections.ts` (the sections and which are built), `settings/components/settings-screen.tsx` (the list), `settings/components/section-screen.tsx` (a section's page and the "coming" one), `settings/components/appearance-form.tsx`, `settings/components/account-actions.tsx` (sign-out, 4.4.9), `settings/sign-out-store.ts` (the final push and deleting the device database; its own chunk) and `settings/index.ts`; `academics/` (Settings › Academics, ONB-F-006): `academics/queries.ts` (the saved college, programme and term, the lists to change them, how many subjects the server has), `academics/components/academics-settings.tsx` (the onboarding steps, exported by `onboarding/index.ts`, with their own save and labels; a semester with no subjects offers step 3), `academics/components/subject-list.tsx` and `academics/components/subject-form.tsx` (add, edit, archive, restore), `academics/subject-store.ts` (the term's subjects on the device, followed and written; its own chunk), `academics/components/academics-loading.tsx` (the skeleton while the server reads, inside a Suspense on the section's page), `academics/hooks/use-term-subjects.ts` and `academics/index.ts`; `public-site/` (10): `public-site/pages.ts` (the public pages, their share images, what crawlers may not open), `public-site/metadata.ts` (each page's title, description, Open Graph, canonical), `public-site/components/landing.tsx`, `public-site/components/site-header.tsx` and `public-site/components/site-footer.tsx`, `public-site/components/json-ld.tsx` (SEC-S-009's one exception) with `public-site/structured-data.ts` and `public-site/components/home-structured-data.tsx`, `public-site/components/not-found-screen.tsx`, `public-site/components/public-error.tsx` with `public-site/components/error-copy.tsx` and `public-site/copy-server.ts`, `public-site/components/help-page.tsx` (the help page) with `public-site/help-content.ts` (the questions from en.json and the error codes), `public-site/components/help-center.tsx` (the search box, a client component) and `public-site/help-search.ts`, `public-site/components/about-page.tsx`, `public-site/components/help-error-page.tsx` (one page per error code: its message, what happened and what to do; the root's docs/error-codes.md lists the codes), `public-site/components/changelog-page.tsx` (the changelog) with `public-site/changelog.ts` (reads this folder's CHANGELOG.md, as `changeset version` writes it, when the page is built), `public-site/components/legal-page.tsx` (the privacy and terms pages) with `public-site/legal-document.ts` (reads the root's docs/legal when the page is built: a small Markdown subset, anything else fails the build), `public-site/llms.ts` (llms.txt and llms-full.txt) and `public-site/index.ts` | Any feature's logic, a server action, an auth screen |
| `src/lib/supabase/` | Supabase clients: `server.ts` (Server Components and actions), `browser.ts`, `proxy.ts`; `cookies.ts`, the session cookie options all three use (30 days, Lax, Secure off localhost; not HttpOnly, the Owner's choice, ADR-0029); `session-user.ts`, whose session the browser holds, from that cookie and without a request (sync checks it before each push and pull, 4.4.9) | Talking to Supabase, session cookies |
| `src/lib/site-url.ts`, `src/lib/site-origin.ts` | `SITE_URL` (server only) from `siteUrlFrom()`, which next.config.ts imports too: `NEXT_PUBLIC_SITE_URL`, else Vercel's production host, else localhost (PUB-N-005) | Canonical links, absolute addresses, the CORS origin |
| `src/lib/legal.ts` | `TERMS_VERSION`, recorded with each consent (PRV-P-002); a test keeps it equal to the newest heading of the root's docs/legal/CHANGELOG.md | Changing the terms or privacy policy |
| `src/lib/dates.ts` | `formatDate`: a date with a year as `d MMM yyyy` in India Standard Time (spec 0.6) | Showing a date |
| `e2e/` | Playwright: `smoke.spec.ts` (`@smoke`: home, 404, and in both themes every open page, every app page as a seeded student and the welcome page before consent, through `page-checks.ts`: one h1, no console errors or warnings (ADR-0032 allows one WebKit notice), nothing the CSP blocked, no serious axe issues), `public.spec.ts` (journey 15: titles, descriptions, canonical links, share images, JSON-LD, page source, the help search and error pages, the offline page's noindex, robots, sitemap, llms.txt and llms-full.txt, manifest), `settings.spec.ts` (theme and motion kept over a reload, sign-out's SYNC-205 warning, axe), `academics.spec.ts` (Settings › Academics on the device: subjects chosen, added, edited, archived and restored, Cancel on a semester change, a change with no session going to sign-in, axe), `auth.spec.ts` (the auth forms against the real server actions and the local Supabase), `journey-sign-up.spec.ts` (journey 1: sign up, the verification mail from Mailpit through `mailpit.ts`, axe on the first onboarding step, onboarding with a reload on the subjects step, Home), `journey-academics.spec.ts` (Settings › Academics as a seeded student, one per project: a semester change and subjects added, edited and archived, read back from the server in a new browser), `journeys.ts` (signing in as a seeded user, the onboarding steps), `signed-in.setup.ts` (the `setup` project: signs a seeded student, and student6, seeded without consent, in once and saves their sessions in a .auth folder beside it, ignored by git, for the signed-in specs), `turnstile.ts` (a stand-in Turnstile script served in place of Cloudflare's), `slow-network.ts` (holds a page's scripts back, to type and press before they load), `security.spec.ts` (headers, nonces, redirects, CORS, source maps, where Turnstile loads), `api.spec.ts` (health, internal job guards, iCal 404; `cron-secret.ts` is its test-only secret), `shell.spec.ts` (the app shell on the real app pages as the seeded student: keyboard order, current item, both breakpoints, axe), `routes.ts` (one URL per 4.3 page, open or signed-in). `playwright.config.ts` defines the `setup` project and four that depend on it: `chromium`, `webkit`, `pixel-7`, `iphone-14`. Tests tagged `@production` (the public pages in `smoke.spec.ts` and `public.spec.ts`, read-only) also run against production after each release, with `E2E_BASE_URL` set and no server of their own | Adding a page (add it to `routes.ts`), an end-to-end test |
| `vitest.config.ts`, `src/test/` | Unit tests (`src/**/*.test.{ts,tsx}`) with coverage: `src/features/**` must keep 70% (14.1), the rest is reported only; the config sets placeholders for the required variables; component tests start with `// @vitest-environment jsdom` and use Testing Library (ADR-0030); `src/test/server-only.ts` stands in for the `server-only` marker; `src/test/auth-fakes.ts` has the fake Supabase, limiter, Turnstile and breach check; `src/test/intl.ts` and `src/test/link.tsx` stand in for next-intl's server translations and the Next.js Link; `src/test/auth-ui.ts` gives the auth copy and a fake Turnstile; `src/test/pack-fixtures.ts` a small NIT Trichy MCA pack and a stand-in for supabase-js's query builder (onboarding and academics queries) | Adding a unit test, a coverage gate fails |
| `.env.example` | Every 20.1 variable name, empty, with what it is and where it's set | Adding or reading an env var |
| `next.config.ts` | React Compiler, typed routes, no `x-powered-by`, security headers, no browser source maps, the build-time env check | Build settings |

## Deploying

Vercel builds this app from the repo root (the project was imported with root `./`): the root
`vercel.json` sets the Next.js preset, installs with pnpm 10.34.9, runs `next build` here and reads
`apps/web/.next`. Vercel's Next.js builder looks for `next` from the root, so the root
`package.json` also lists `next` (same pin; knip ignores it there). Region `bom1` (Mumbai). Why:
ADR-0025 (`docs/adr/0025-vercel-root-build.md`).

## Rules for this app

- Strings come from `messages/en.json` through next-intl (`getTranslations` on the server). No
  string concatenation for sentences: use ICU placeholders.
- Format numbers and dates with `Intl` in `en-IN` (spec 4.7), tabular figures in tables.
- Exactly one h1 per page (9.3). Every page has `<main id="main">` for the skip link.
- Styles use the token utilities only (`bg-paper`, `text-ink-2`, `text-h1 font-display`, `p-4`);
  Tailwind's default scales are removed. The list is in `packages/ui/CLAUDE.md`.
- Themes: tokens follow the device; `<html data-theme="dark">` forces Dark (SET-F-010). The
  student's choice reaches `<html>` through `src/lib/appearance/` (the pre-paint script first);
  `<html data-motion>` carries a motion choice for CSS that runs before the shell.
- Typed routes are on: `Link href` and `redirect` only accept real paths.
- Routes import a feature through its `index.ts` (4.5). The one exception is `(public)/error.tsx`,
  a client module that imports `public-site/components/public-error.tsx` directly, since the index
  also exports server-only code.
- No `useMemo`, `useCallback` or `memo` by hand: the React Compiler does it (PERF-N-010).
- `package.json` declares `"sideEffects": ["*.css"]`: the bundler drops what a page doesn't use,
  including other screens re-exported by a feature's `index.ts`. A module that must run just
  for being imported has to be added to that list.
- Auth pages count against the 150 KB public budget (PERF-N-003). Client components get their
  strings as props from a server component, not through next-intl's client runtime, and load
  heavy code (Zod's core, the Supabase client) after the page.
- Read the environment only through `serverEnv` (`src/lib/env.ts`) and `publicEnv`, never
  `process.env` elsewhere. When code first reads a variable, make it required in
  `env-schema.ts` (clarification h) and set it in Vercel before merging. Exceptions stay
  optional: a variable whose absence makes the code fail closed while it only guards placeholders
  (`CRON_SECRET` until Stage 5), the ones Vercel sets itself (`VERCEL_GIT_COMMIT_SHA`,
  `VERCEL_ENV` and their `NEXT_PUBLIC_` copies), `NEXT_PUBLIC_SENTRY_DSN` (no DSN, no reporting:
  local development and CI) and `ATTENDO_E2E` (Playwright only). Browser code (the Supabase and
  lazy Sentry clients) reads `browserEnv` instead of `publicEnv`, to keep the Zod schema out of
  its chunks (ADR-0027).
- A new private route gets its rule in `src/lib/routing/access.ts`, and its layout calls
  `connection()` so the nonce applies. Public pages stay static.
- A new outside host (script, image, API) goes into `csp.ts`, with a test.
- Route handlers answer errors with `errorResponse` and set `NO_STORE`; logs go through `logger`
  with codes and counts only, never `console` or personal data. A caught error that ends a request
  also goes to `reportError(error, code)`; uncaught ones reach Sentry by themselves.
- Nothing imports `@sentry/nextjs` into first-load code except `instrumentation.ts` (server):
  in the browser it costs 81 KB (ADR-0027).
- An internal job route is `export const POST = internalJob(name, job)` and nothing else;
  service-role code lives only in `src/server/internal/` (`.claude/rules/internal-jobs.md`).

## Commands (from this folder)

- First time: copy `.env.example` to `.env.local` and fill `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the local values from `pnpm exec supabase status`, or the
  staging project's). The build and the server stop with the variable's name when one is missing.
- `pnpm dev` (http://localhost:3000; `pnpm dev` at the repo root does the same), `pnpm build`,
  `pnpm start`, `pnpm lint` (runs `next typegen` first, so the typed `PageProps` exist),
  `pnpm typecheck`, `pnpm test` (Vitest).
- `pnpm build && pnpm test:smoke`: the smoke set on `next start` (port 3100), Chromium only, as
  every PR runs it. `pnpm test:e2e` runs every test on all four projects (`chromium`, `webkit`,
  `pixel-7`, `iphone-14`), as the nightly workflow does; `--project=<name>` picks one. Both sign
  in to the local Supabase stack, as CI does (`.github/actions/local-supabase`): start it, run
  `pnpm seed:test-users` from the root with `SUPABASE_SERVICE_ROLE_KEY` (the stack's `SECRET_KEY`
  from `pnpm exec supabase status`) and a `TEST_USER_PASSWORD` of your choice, build with the
  stack's URL and publishable key, then run Playwright with the same `TEST_USER_PASSWORD`. The
  academics journey wants its student new: before running it again, `pnpm exec supabase db reset`
  and seed the users again. Cloudflare checks the dummy Turnstile token under its test secret, so
  sign-up needs the internet. Where Playwright can't download browsers, set
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium (it serves `chromium` and `pixel-7`;
  WebKit then can't run). On the Owner's Windows PC, set `PLAYWRIGHT_BROWSERS_PATH` to a folder on
  `D:` before `playwright install`, so the browsers don't fill `C:`. With `E2E_BASE_URL` set,
  Playwright starts no server and opens that site instead: the Release workflow runs
  `playwright test --project=chromium --no-deps --grep @production` against production.
