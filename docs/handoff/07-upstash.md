# 7. Upstash: rate limits

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). Code:
`apps/web/src/server/rate-limit.ts` (rules, tested) and `apps/web/src/server/services.ts` (wiring).

## What is used

- One Upstash **Redis** database named `attendo`, free plan, region `ap-south-1` (Mumbai), shared
  by staging and production. Reached over REST with `@upstash/redis` and `@upstash/ratelimit`.
- No QStash, no webhooks, so there is no webhook signing key.
- Upstash deletes a free database after about 30 days without a request, and only sign-ins reach
  it, so `/api/health` (the keep-alive and the uptime monitor call it) sends a `PING` at most once
  an hour per server instance (`apps/web/src/server/health-redis.ts`, OPS-N-007).
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are required by the app (the build fails
  without them) and set in Vercel for every environment. CI and nightly runs use placeholders.

## Key prefixes

`attendo:<VERCEL_ENV>:<limit name>`, where `VERCEL_ENV` is `production`, `preview` or
`development` (local runs fall back to `development`). The rest of the key is the first 32 hex
characters of an HMAC-SHA-256 of the parts (IP address, email) keyed with `TURNSTILE_SECRET_KEY`,
so no personal data reaches Upstash (PRV-P-006, SEC-S-024).

## Limits (sliding windows, SEC-S-018 and AUTH-F-003)

| Name | Limit | Counted per |
|---|---|---|
| `signIn` | 5 per 10 minutes | IP address and email |
| `signUp` | 60 per hour (a class shares an address, ADR-0034) | IP address |
| `signUpEmail` | 3 per hour | email |
| `passwordReset` | 3 per hour | email |
| `resend` | 3 per hour | email |
| `resendMinute` | 1 per 60 seconds | email |
| `resendDay` | 5 per day | email |

Over a limit, sign-in shows AUTH-105 and the others SYS-429. Supabase Auth's own limits stay on
behind these.

## TTL and failure rules

- The TTLs are the window lengths: `@upstash/ratelimit` sets them; the app sets no TTL of its own.
- Each check times out after 1 second. On a timeout or an error the request goes ahead (fail open)
  and a `rate_limit_unavailable` warning is logged with counts only. Failing closed would lock every
  student out while Upstash is down.
- `analytics: false`, so Upstash keeps no extra analytics keys.
- Rotating `TURNSTILE_SECRET_KEY` changes every key, so every window starts afresh.
