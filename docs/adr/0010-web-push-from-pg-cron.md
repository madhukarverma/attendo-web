# ADR-0010: Web Push, sent from a Next.js route that pg_cron triggers every minute

- Status: Accepted
- Date: 2026-12-10

## Context

Students want reminders before classes, when a reminder is due, and when their class group posts a
change (NTF-F-003). Notifications must arrive within a minute or two of their time, work when the
app is closed, need no extra paid service (ADR-0002), and never be sent without opt-in
(rule 0.4.9). The app is a PWA (ADR-0001).

## Decision

- Notifications use the Web Push standard with VAPID keys. The `web-push` package runs on the
  server only (3.3), and each device subscribes separately (NTF-F-002). Its major is chosen when
  it's first used, because 3.x looks unmaintained ([ADR-0021](0021-pinned-versions.md)).
- Supabase pg_cron calls `POST /api/internal/tick` every minute through pg_net, with the header
  `x-cron-secret` (NTF-F-004). The route checks the secret in constant time (SEC-S-005).
- The tick handler finds notifications with `fire_at` in the last 2 minutes, inserts them (a
  unique key prevents duplicates), sends them, and drops a subscription after 3 consecutive
  404 or 410 responses. It runs on the Node.js runtime with `maxDuration` 60 seconds, batches its
  queries, and writes a `job_runs` row each time (OPS-N-004, PERF-N-012).
- The same pattern drives the daily and weekly jobs (`/api/internal/daily`, `/weekly`, 4.3).
- Push is enabled only from Settings or an in-context prompt, never on page load (NTF-F-001).

## Consequences

- One scheduler and one code path for every notification, with no third-party push service
  holding user data.
- Vercel Hobby can't run a job every minute (its cron runs at most once a day), but pg_cron is
  included in Supabase Free. About 43,000 tick calls a month fit within Hobby's function
  allowance.
- The 2-minute window plus the unique key means a missed or doubled tick neither loses nor
  repeats a notification.
- On iOS, push works only after the PWA is added to the Home Screen; the app explains this.
- `CRON_SECRET` lives in two places (Vercel and Supabase Vault, 20.1), and rotating it
  means changing both.
- If a Supabase project pauses, its jobs stop; the keep-alive (OPS-N-007) prevents that.

## Alternatives considered

- Vercel Cron: once a day at most on Hobby.
- GitHub Actions schedules: no shorter than every 5 minutes, and often delayed.
- Supabase Edge Functions: a second runtime (Deno) to maintain; `supabase/functions/` stays
  unused in v1.
- Firebase Cloud Messaging or OneSignal: another vendor holding device tokens and user data.
