# 8. Sentry: error reporting

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). Code: `apps/web/src/lib/sentry/` and
`apps/web/src/instrumentation.ts`. Why: OPS-N-001, SEC-S-024, ADR-0027.

## Account

Developer (free) plan, organisation `attendo-j2`, one Next.js project `attendo-web`. Its data
storage location is the EU region, Frankfurt in Germany (seen in the dashboard on 17 Dec 2026),
which `docs/legal/privacy.md` states. In the
project's Security and Privacy settings, "Prevent Storing of IP Addresses" is on and the data
scrubbers stay on. The DSN is `NEXT_PUBLIC_SENTRY_DSN` in Vercel for every environment; without it
nothing is sent (local runs and CI).

## Instrumentation

- **Server:** `instrumentation.ts` checks the environment once at start-up (SEC-S-002), then calls
  `initServerSentry()` (`Sentry.init`). `onRequestError` hands Sentry every uncaught error from a
  page, layout, route handler or the proxy. Caught errors that end a request go through
  `reportError(error, code)` (`lib/sentry/report.ts`).
- **Browser:** `SentryLoader` (`app/_components/sentry-loader.tsx`) imports
  `lib/sentry/client.ts` once the page is idle, in its own chunk, and starts a bare `BrowserClient`
  with only the global-handlers, linked-errors and dedupe integrations. The documented
  `Sentry.init` setup adds 81 KB to every page's first load, and even loaded later it is 114 KB.
  The cost of the bare client: no browser traces, and errors before the loader runs are missed.
- Nothing else may import `@sentry/nextjs` into first-load code.
- There is no `withSentryConfig` wrapper in `next.config.ts`.

## Sampling, tags and scrubbing

- Server traces sampled at 10% (`TRACES_SAMPLE_RATE = 0.1`); browser traces at 0; no session
  replay.
- Every event carries a `code` tag: the known error code from `reportError`, or `SYS-900` for an
  uncaught error (`beforeSend`).
- `release` is the commit (`VERCEL_GIT_COMMIT_SHA`), `environment` is `VERCEL_ENV`.
- All of the SDK's data collection is switched off field by field (`NO_DATA_COLLECTION` in
  `options.ts`), and `scrub.ts` removes request bodies, cookies, headers, query strings, emails and
  IP addresses from events, spans and breadcrumbs; every UUID becomes `[id]`.
- No `ignoreErrors` or `denyUrls` lists are set.

## Not done yet

- **Source maps:** none are uploaded, and browser source maps are off on purpose
  (`productionBrowserSourceMaps: false`, SEC-S-026). `SENTRY_AUTH_TOKEN` stays unset until releases
  upload source maps.
- **Tunnel route:** none. The CSP's `connect-src` allows the DSN's origin directly.
- Lighthouse runs block Sentry's hosts (`lighthouserc.cjs`), which only get traffic on an error.
