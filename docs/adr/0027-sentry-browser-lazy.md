# ADR-0027: Sentry in the browser loads after the page, as a bare client

- Status: Accepted
- Date: 2026-12-11

## Context

OPS-N-001 asks for Sentry on browser and server errors, with the release, the error code as a
tag, traces at 10% and session replay off. SEC-S-024 forbids personal data in Sentry. PERF-N-003
holds public pages to 150 KB of gzipped first-load JavaScript (ADR-0026), and Next.js and React
already use 137 KB of it. PERF-N-007 asks for dynamic imports for heavy modules.

Stage 0 TG14 measured `@sentry/nextjs` 11.26.0 on the placeholder app:

- The documented setup (`Sentry.init` in `instrumentation-client.ts`) adds 81 KB to every page's
  first load: 218 KB against the 150 KB budget, and over the 220 KB app shell budget too.
- The same `Sentry.init` loaded later, in its own chunk, is still 114 KB: its defaults bring
  browser tracing and the React and router instrumentation.
- A bare `BrowserClient` with only the error integrations (uncaught errors and rejections, error
  causes, duplicates) is 22 KB, once the environment is read without Zod (Zod alone was 31 KB of
  that chunk).

On 11 Dec 2026 the Owner asked the Agent to decide everything in the Stage 0 build without
approval questions while they are away, so this ADR is Accepted on that instruction. The Owner
can revisit it, browser traces above all, at the Stage 0 acceptance (TG19).

## Decision

- The browser loads Sentry after the page: `SentryLoader` (in the root layout) imports
  `src/lib/sentry/client.ts` when the browser is first idle (at most 4 seconds after load). That
  module starts a bare `BrowserClient` with `globalHandlersIntegration`, `linkedErrorsIntegration`
  and `dedupeIntegration`, all imported from `@sentry/nextjs`. No browser tracing and no replay.
- It reads its three public values from `src/lib/browser-env.ts`, which reads the inlined
  `NEXT_PUBLIC_*` names without Zod; the build has already checked them (`next.config.ts`), and
  a malformed DSN counts as unset there too.
- Two of those values, `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` and `NEXT_PUBLIC_VERCEL_ENV`, are
  public beyond the six names SEC-S-001 lists. They are Vercel's own system variables: a commit
  SHA of a public repository and the name of an environment, not secrets. SEC-S-001's purpose,
  no secret in the browser, holds; the leak check (TG13) still searches every server-only value.
- The server uses `Sentry.init` from `instrumentation.ts`, and Next.js passes every uncaught
  request error to `captureRequestError` (`onRequestError`). Server traces are sampled at 10%.
- Both share `src/lib/sentry/options.ts`: the DSN, the release (Vercel's commit SHA), the
  environment (Vercel's), `dataCollection` with every field off (user info, cookies, headers,
  bodies, query strings, database query data, queue arguments, stack frame variables, GraphQL,
  AI and MCP content; only the five source lines around each frame are kept), `beforeSend` (an error
  without a code is tagged `SYS-900`, then scrubbed by `scrub.ts`, which also cleans every
  breadcrumb, at any depth, and every trace span). Caught errors go through
  `reportError(error, code)`, which sets the `code` tag.
- `withSentryConfig` is not used: it exists for source map upload, which waits until releases
  (PUB-N-011), and for automatic instrumentation the bare setup doesn't need.
- The content security policy allows only the DSN's own host in `connect-src`, instead of every
  Sentry ingest host.

## Consequences

- First-load JavaScript is unchanged (137.5 KB). The 22 KB chunk arrives while the browser is
  idle; Lighthouse mobile still scores 98 to 99 on `/` and `/sign-in` with it loaded.
- Errors thrown in the browser before Sentry loads (the first second or so) are not reported.
  The server reports its own errors from the start.
- No browser performance traces. Core Web Vitals (PERF-N-001) come from Vercel's analytics or
  Lighthouse instead; if browser traces are needed later, they are a separate decision because
  browser tracing adds most of the 114 KB.
- Free tier: the Developer plan's 5,000 errors a month. The forced-error route for the
  end-to-end check (`/api/e2e/error`) is a 404 unless the Playwright server sets `ATTENDO_E2E`,
  so nobody else can spend that quota.
- Without `NEXT_PUBLIC_SENTRY_DSN` nothing is sent (local development and CI).

## Alternatives considered

- `Sentry.init` in `instrumentation-client.ts`, the documented setup: 81 KB over budget.
- Raise the public budget again: PERF-N-003 says never silently, and the lazy client meets it.
- Report browser errors through our own endpoint to the server SDK: more code to own, and still
  needs a browser-side handler.
- `@sentry/browser` directly: not on the approved list (spec 3.3); the same exports come through
  `@sentry/nextjs`.
