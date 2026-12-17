# Runbook: free-tier limits

Spec 3.2 and 3.4 (Attendo costs nothing), OPS-N-006 (the free-tier guard), Stage 0 TG18. Never
upgrade a plan or add a card to fix a limit: that costs money, so the Owner decides, and Claude
stops and asks (spec 0.5).

## The limits (checked 12 December 2026)

Limits change; check the linked page when a number matters.

| Service | Free limit | What happens at the limit | Where to look |
|---|---|---|---|
| [Supabase Free](https://supabase.com/pricing), per project | 500 MB database, 1 GB file storage, 50,000 monthly active users, 5 GB egress (plus 5 GB cached), 2 active projects | Supabase emails and may restrict the project; pauses after a week of low activity (`supabase-paused.md`) | Supabase › the project › Usage (both projects) |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby), a month | 100 GB Fast Data Transfer, 10 GB Fast Origin Transfer, 1,000,000 CDN requests, 1,000,000 function invocations, 4 hours of Active CPU, 360 GB-hours of provisioned memory, 5,000 image transformations, 50,000 Web Analytics events, 10,000 Speed Insights events (30 days), 100 deployments a day | The feature stops until 30 days have passed (Web Analytics: 7 days) | Vercel › Usage (no API on Hobby, so the monthly check below) |
| [Upstash Redis Free](https://upstash.com/pricing/redis) | 500,000 commands a month, 250 MB data, 10 GB bandwidth, 1 database; a free database with no request for about 30 days is deleted (warning emails first), so `/api/health` sends a PING, at most once an hour per server instance (`apps/web/src/server/health-redis.ts`) | Requests are refused, so rate limits fall back as each route decides | Upstash › the database › Usage |
| Sentry Developer | 5,000 errors a month (spec 3.2) | New errors are dropped until the month ends | Sentry › Stats |
| Gmail SMTP | About 500 emails a day, shared by auth and app emails (spec 3.2) | Sign-up and reset emails stop until the next day | The Attendo Gmail account |
| GitHub, public `attendo-web` | Standard runners without a monthly cap | None for minutes; keep CI lean anyway (15.4) | Actions tab |
| GitHub, private `attendo-backups` | GitHub Free's allowance for private repositories (minutes and artifact storage) | Backups stop: minutes come back the next month, storage as old artifacts expire (30 days) | GitHub › Settings › Billing and licensing |
| UptimeRobot Free | 5-minute checks (spec 3.2) | Not a usage limit | UptimeRobot dashboard |
| Cloudflare Turnstile | Free | Not a usage limit | Cloudflare › Turnstile |

## The automatic guard (OPS-N-006, from the stage that adds the weekly job)

Every Monday at 06:00 IST `/api/internal/weekly` records database size, storage used, monthly
active users, and push and email counts; the console shows them against the limits above, and
anything above 80% emails `OWNER_ALERT_EMAIL`. Until that job exists, the monthly check covers
Supabase and Upstash too.

## Monthly check (first Monday of each month, 10 minutes)

1. Vercel › the team › Usage, last 30 days: compare each row in the table with its limit.
2. Supabase › attendo-prod › Usage, then attendo-staging › Usage.
3. Upstash › the database › Usage.
4. Sentry › Stats: errors this month.
5. GitHub › `attendo-backups` › Actions › Weekly backup: the latest run is green and its artifacts
   are listed.
6. Anything above 80%: follow the next section. Everything below: nothing to record.

## Above 80% of a limit

Find the cause before cutting anything. Usually it is one of these:

- **A bug that loops:** a page re-fetching, a sync retry storm, a job running every second. Sentry
  and Vercel › Observability show the hot route. Treat it as SEV2 (`incident.md`) and fix it.
- **Bots or abuse:** Vercel › Firewall shows the sources; turn on Attack Mode or block IPs, check
  Turnstile is on the form being hit.
- **Real growth:** good news, but the plan stays free. Options that cost nothing: cache public
  pages longer, lower Sentry's trace sample rate, trim images, move work from functions to the
  client. Deleting rows sooner than PRV-P-007 says is deleting user data: only with the Owner's
  decision (0.5).

Write down which option you took in STATUS.md's open issues. If none of them keeps Attendo within
the free limits, stop and ask the Owner; never upgrade on your own.

## At 100%

The app degrades rather than breaks: what students see depends on the service (no new sign-ups
when emails stop, no reminders when functions stop, the database read-only or paused). Post a
status page note (`incident.md` step 4) saying what doesn't work and when it comes back (the
next month, or the next day for email).
