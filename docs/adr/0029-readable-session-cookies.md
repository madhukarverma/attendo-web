# ADR-0029: The Supabase session cookies stay readable by the browser client

- Status: Accepted
- Date: 2026-12-12

## Context

AUTH-F-005 (and ADR-0006, which this ADR refines for cookies) asked for `HttpOnly` session cookies.
`@supabase/ssr`, which the spec names for sessions, writes them readable by JavaScript, because its
browser client reads the session from them: the offline engine calls the sync RPCs from the browser
with the user's session (4.4, 4.6), and Google sign-in finishes in the browser. `HttpOnly` cookies
would mean sending every browser Supabase call through a server route that adds the session.

The risk of readable cookies: a script running on one of the site's pages could read the session.
Signed-in pages carry the nonce CSP (SEC-S-028); pre-rendered public pages allow inline scripts
(ADR-0023) but carry no user content. Refresh tokens rotate with reuse detection, and "Sign out
everywhere" revokes them.

Stage 1 TG7 asked the Owner on a decision card; on 12 Dec 2026 they chose "Keep them readable".

## Decision

- The session cookies are not `HttpOnly`, as `@supabase/ssr` writes them. They are `Secure`
  (except on a local http server), `SameSite=Lax` and last 30 days, written again on every
  refresh (D2, `apps/web/src/lib/supabase/cookies.ts`).
- The browser client talks to Supabase directly, so the sync engine (TG10) uses it as planned.
- Spec AUTH-F-005 now says so.

## Consequences

- No server route in front of Supabase's API: less code, no extra hop for every sync, and no
  Vercel Hobby function invocation per sync call (the free-tier limits of ADR-0002).
- Scripts on our pages could read the session, so the CSP stays strict on signed-in pages: no
  third-party scripts there, and a new script source needs a threat-model review (SEC-S-030).
- If a later stage puts user content on a page without the nonce CSP, revisit this ADR first.

## Alternatives considered

- `HttpOnly` cookies with a server route that adds the session to every browser Supabase call:
  closes the read risk, but every sync and auth call takes a server hop, and the route becomes a
  new place to get access checks wrong.
