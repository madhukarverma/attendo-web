# ADR-0006: Sign-in with Google, or email and password

- Status: Accepted; for session cookies, refined by [ADR-0029](0029-readable-session-cookies.md);
  for what sign-up says of an account that exists, changed by
  [ADR-0037](0037-sign-up-says-an-account-exists.md)
- Date: 2026-12-10

## Context

Students need an account so their data follows them across devices (ADR-0007). Most have a Google
account, but some prefer not to link it, and the college email may not be Google-hosted. Sign-in
must resist account enumeration and abuse (8.1, SEC-S-018), and auth emails must be free
(ADR-0002).

## Decision

- Two sign-in methods, both through Supabase Auth (8.1):
  - Google OAuth, started in the browser with `signInWithOAuth`, returning to `/auth/callback`;
  - email and password, with email verification before `/app` and password reset.
- Passwords need at least 10 characters, a strength meter and leaked-password protection
  (AUTH-F-001). Reset links are single use and expire in 1 hour; a reset signs out other
  sessions (AUTH-F-004).
- Email sign-in, sign-up, reset and "Resend email" run as server actions, so Cloudflare Turnstile
  and the Upstash rate limits apply (AUTH-F-009).
- Responses never reveal whether an email has an account (AUTH-F-008).
- A Google sign-in whose email matches a verified email account links to it (AUTH-F-007).
- Sessions use `@supabase/ssr` cookies (`HttpOnly`, `Secure`, `SameSite=Lax`), with rotating
  refresh tokens (AUTH-F-005). Staff also need TOTP (ADR-0015).
- Auth emails go through the Owner's Gmail account as Supabase custom SMTP (3.2). Since 23 Dec
  2026 they are Attendo's own (`supabase/templates/`), with a link to `/auth/callback` that
  carries a token hash, so it works in any browser for its hour. Supabase's default link needs
  the browser that asked, within 5 minutes (PKCE): the first UAT sign-up failed on it.

## Consequences

- Most students sign in with one tap; others aren't forced to use Google.
- Google sign-ups skip the sign-up form, so `/welcome` collects the 18+ confirmation and the
  terms before anything else (AUTH-F-002).
- Gmail allows about 500 emails a day, shared with app emails. That's enough for one batch, and
  OPS-N-006 counts them.
- Supabase lists leaked-password protection as a paid-plan feature. If it can't be turned on for
  a free project, Stage 1 stops and asks the Owner (0.5) rather than paying; the length rule and
  strength meter apply either way.
- The Google OAuth client needs the Owner to set authorised origins and redirect URLs per
  environment (TG14).

## Alternatives considered

- Google only: simplest, but excludes students who don't want to link Google.
- Magic links only: every sign-in costs an email from the shared Gmail allowance.
- Auth.js or Clerk: another service or library to secure, and Clerk's free tier adds a vendor
  holding student data.
