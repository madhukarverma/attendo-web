# ADR-0023: Split content security policy: nonces on dynamic pages, a static policy elsewhere

- Status: Accepted
- Date: 2026-12-10

## Context

A strict content security policy is the main defence against cross-site scripting, and SEC-S-028
requires security headers on every response, graded A by securityheaders.com. The strongest CSP
uses a per-request nonce, but a nonce makes a page render on every request. Public pages (the
landing page, about, privacy, help, error pages) are pre-rendered and served from the CDN for
speed (4.3, PERF-N-002, PERF-N-008), so they can't carry a per-request nonce.

## Decision

- **Dynamic pages** (`/app`, `/console`, auth screens) get a per-request nonce from the proxy
  (`apps/web/src/proxy.ts`), with `script-src 'nonce-…' 'strict-dynamic'`.
- **Pre-rendered public pages** use a static policy with `script-src 'self' 'unsafe-inline'`
  plus the allow-list. They render no user content.
- Both policies have `default-src 'self'`, an explicit allow-list for Supabase, Sentry, Vercel
  Analytics and Turnstile, and `frame-ancestors 'none'`.
- Every response also sends `Strict-Transport-Security: max-age=63072000; includeSubDomains;
  preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  a `Permissions-Policy` with camera, microphone and geolocation off, and
  `Cross-Origin-Opener-Policy: same-origin`.
- Proof (decision D6): CI fetches the protected preview through the bypass header and asserts
  every header and the CSP rules securityheaders.com grades. The Owner runs the manual
  securityheaders.com scan on the first production deploy (Stage 1) and at every release.

## Consequences

- Pages that show user data get the strongest policy; public pages keep CDN caching and their
  Lighthouse score.
- `'unsafe-inline'` on public pages is weaker. That's acceptable only because they render no
  user content; a public page that starts showing user content must move to the nonce policy.
- Two policies must be kept in step, so one builder (`apps/web/src/lib/security/csp.ts`, TG11)
  makes both from the same allow-list, and tests cover each.
- Every new third-party origin needs a change to the allow-list and its tests (PERF-N-015 keeps
  that list short).

## Alternatives considered

- Nonces everywhere: every public page would render on demand, losing CDN caching and speed.
- Hash-based CSP for static pages: inline script hashes change with each build and would need
  tooling to keep in step; worth revisiting if Next.js supports it well.
- No CSP, or a report-only policy: fails SEC-S-028.
