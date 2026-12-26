# ADR-0034: 60 students an hour may sign up from one network

- Status: Accepted; for the answer to an existing address, changed by
  [ADR-0037](0037-sign-up-says-an-account-exists.md)
- Date: 2026-12-23

## Context

SEC-S-018 allowed 3 sign-ups an hour per IP address, so that a script can't make accounts or send
mail in bulk. But Attendo serves one batch (spec 1.2), whose students sit in the same rooms: a
campus Wi-Fi network, like a mobile carrier's, usually shows one public address for everyone on
it. On the day the class hears about the site, the 4th classmate in an hour to sign up with email
would get SYS-429. ("Continue with Google" starts in the browser and has no such limit,
AUTH-F-009.)

Other guards stand around this limit. Turnstile comes before it and fails closed (AUTH-F-002).
Supabase sends at most 100 auth emails an hour in production, and Gmail about 500 a day (spec
3.2). "Resend" and "Forgot password" also count per email, 3 an hour. Sign-up didn't, though
every sign-up with an unconfirmed address sends its email again: only the 3 per IP address kept
one inbox from filling up. And the limit holds on the site's own form only: a script can call
Supabase Auth directly with the public key, past Turnstile and Upstash, and meets just Supabase's
own limits (threat model, accepted risks).

The Owner has asked the Agent to decide technical matters without approval questions, so this ADR
is Accepted on that instruction, as ADR-0033 was. The Owner was told on 23 Dec 2026, during the
Stage 1 UAT, and can reverse it.

## Decision

- Sign-up allows 60 an hour per IP address (was 3), and now 3 an hour per email too.
- The count per email comes last, just before Supabase sends the email, so a password refused as
  leaked doesn't use it up.
- Turnstile, the other SEC-S-018 limits and the answers (SYS-429 above a limit, the same "check
  your inbox" for a new and an existing address) stay as they are. SEC-S-018 notes the change.

## Consequences

- A class can sign up together. 60 of the hour's 100 emails leaves 40 for resends, resets and
  other networks. A 61st student can wait, switch to mobile data or continue with Google.
- One address gets at most 3 sign-up emails an hour through the site, from all networks together,
  where each network could send it 3 before. Aliases of one inbox (`name+tag@gmail.com`) count
  apart.
- A script gains little, since one that calls Supabase Auth directly never met this limit. Through
  the site, one that kept passing Turnstile from one IP address could use up Gmail's day in about
  8 hours, and everyone's auth emails would stop until the next day; the answer to that is a lower
  `signUp` number in `apps/web/src/server/rate-limit.ts`.
- One more Upstash command per sign-up, well within the free plan (ADR-0002).

## Alternatives considered

- Keep 3 an hour: safest against scripts, and it locks out most of a class on its first day.
- No limit per IP address, only per email: nothing would then slow a script that passes Turnstile
  with a new address each time.
- A higher limit for the campus network alone: its addresses can change without notice, and
  students on mobile data share one too.
- A count per browser (a cookie): a script starts without cookies every time.
