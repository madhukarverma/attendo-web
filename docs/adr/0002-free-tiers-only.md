# ADR-0002: All services on free tiers only

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo is a free student project with no income and no budget (spec 1.1). The Owner is a
student and must never be asked for card details (3.4). Every service in 3.2 has a free tier
that covers one batch of students with room to spare, as long as usage is watched.

## Decision

- Every service runs on its free plan, with no paid plan, no paid add-on and no card on file
  (3.2, 3.4): Vercel Hobby, Supabase Free (two projects, `attendo-staging` and `attendo-prod`),
  Gmail SMTP, Sentry Developer, Upstash Redis, Cloudflare Turnstile, UptimeRobot, Vercel Web
  Analytics, GitHub (public repository and Actions) and Dependabot.
- The running cost is ₹0 a month. Anything that would cost money, need a card or change a
  free-tier limit stops the work, and the Agent asks the Owner (0.5).
- OPS-N-006 records usage weekly (database size, storage, monthly active users, push and email
  counts) and emails `OWNER_ALERT_EMAIL` above 80% of a limit. Vercel usage has no free API, so
  the Owner checks it monthly (`docs/runbooks/free-tier.md`).

## Consequences

- Nothing to pay, ever, and nothing to cancel.
- Free-tier limits shape the design:
  - Supabase Free pauses a project after 7 days without activity, so the keep-alive job
    (OPS-N-007, clarification d) pings both projects;
  - it has no point-in-time recovery, so a weekly encrypted `pg_dump` runs instead (16.4).
    Decision D3 runs it from a free private repository, `attendo-backups`, so the artifacts
    aren't downloadable from the public repository. It uses about 2 of the 2,000 free private
    Actions minutes a week;
  - Vercel Hobby runs scheduled jobs at most once a day, so the minute job is triggered by
    pg_cron (ADR-0010);
  - Gmail sends about 500 emails a day, shared by auth and app emails;
  - Sentry keeps 5,000 errors a month, and UptimeRobot checks every 5 minutes.
- Vercel Hobby is for personal, non-commercial projects. Attendo qualifies while it earns
  nothing; any income, including ads, would mean revisiting this ADR.
- No vendor support contract. Incidents follow `docs/runbooks/` (16.3).

## Alternatives considered

- Paid plans (Vercel Pro, Supabase Pro): better limits and built-in backups, but they cost money
  every month and need a card.
- Self-hosting on a free cloud VM: no managed auth or backups, and the Owner would run the
  servers (ADR-0022).
