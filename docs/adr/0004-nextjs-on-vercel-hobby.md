# ADR-0004: Next.js (App Router) with TypeScript, hosted on Vercel Hobby

- Status: Accepted; the fallback to `next build --webpack` for the service worker is superseded by
  [ADR-0036](0036-service-worker.md)
- Date: 2026-12-10

## Context

Attendo needs fast static public pages for search and sharing (10.1, PERF-N-002), a client-side
app shell that works offline (4.8), server code for auth actions, internal jobs and the calendar
feed (4.3), and a host that's free and close to students in India (3.2). The Agent writes almost
all of the code, so strong types and a mainstream framework reduce mistakes.

## Decision

- The app is Next.js 16 with the App Router, React 19 and TypeScript in `strict` mode
  (rule 0.4.11), in `apps/web`.
- Next.js 16 specifics (3.1):
  - the request interceptor is `apps/web/src/proxy.ts`, because Next.js 16 renamed
    `middleware.ts` to `proxy.ts`. It refreshes the session, sets the CSP nonce (ADR-0023) and
    handles the redirects in 4.3;
  - `next build` uses Turbopack. If `@serwist/next` can't build with Turbopack at the pinned
    version, the build uses `next build --webpack`, recorded in ADR-0021;
  - the React Compiler is on if it's stable in the pinned version (PERF-N-010).
- TypeScript is pinned to 6.0.3, not the 5.x in the 3.3 table (decision D4): 5.x has had no
  release since 5.9.3 in Sep 2025, and 6.0 is the newest major `typescript-eslint` supports. See
  [ADR-0021](0021-pinned-versions.md).
- Hosting is Vercel Hobby, with functions in region `bom1` (Mumbai), pinned in
  `apps/web/vercel.json` (clarification g). Node.js is 26.x, Vercel's default LTS.
- Vercel's production branch is `production`; `main` deploys to staging, and every PR gets a
  protected preview (15.4, SEC-S-019).

## Consequences

- Static, server and client rendering live in one framework, so each route in 4.3 can use the
  cheapest mode that works.
- Vercel builds, deploys, rolls back and scales with no servers to run (ADR-0022).
- Hobby is for non-commercial use only (ADR-0002), runs scheduled jobs at most once a day (hence
  ADR-0010), and has no usage API (OPS-N-006 relies on a monthly manual check).
- TypeScript 6.0 is newer than the spec's table. Moving to 7.x waits until `typescript-eslint`
  supports it, through a new ADR.
- Next.js majors change conventions (as with `proxy.ts`), so upgrades need care and their own PR.

## Alternatives considered

- Vite with React Router: no built-in server rendering or route handlers, so a separate backend
  would be needed.
- Remix or React Router framework mode, SvelteKit, Astro: workable, but less common, and the
  approved stack (3.3) is built around Next.js.
- Netlify or Cloudflare Pages: free too, but Vercel runs Next.js features first and supports the
  Mumbai region on Hobby.
