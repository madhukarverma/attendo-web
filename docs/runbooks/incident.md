# Runbook: incident response

Spec 16.3 (severities and the six steps), 20.5 (postmortem template), Stage 0 TG18. Attendo has
one operator, the Owner; Claude helps in a chat or a pull request. Keep a timeline in IST
(UTC+05:30) from the first minute: time, what you saw, what you did.

## Severity

| Severity | Meaning | Examples | Response |
|---|---|---|---|
| SEV1 | Data loss or exposure; site down | `/app` or sign-in down for everyone; one student can read another's rows; a secret leaked | Act immediately; also follow `data-breach.md` if personal data may be exposed or lost |
| SEV2 | A core feature broken (marking, sync, sign-in) | Marks don't save; sync loops; Google sign-in fails | Act the same day |
| SEV3 | Minor bug | A wrong label, a layout glitch, a slow page | Fix in the next release |

When unsure, pick the higher severity, and lower it once you know more.

## 1. Detect

Where an incident shows up first:

- UptimeRobot emails when `/` or `/api/health` stops answering (OPS-N-003, once the Owner sets it
  up; until then nothing watches the site between keep-alive runs).
- Sentry emails on a new kind of error (its default alert rule, OPS-N-001). The error code is a
  tag, never a user's data.
- GitHub emails when a workflow fails: Keep-alive (database or app down), Nightly, the weekly
  backup in `attendo-backups`.
- Vercel emails when a production deployment fails.
- A student's report: feedback in the app (Stage 8), the support address, or the class group.
- The console's System page (Stage 9): the last successful `tick` is older than 5 minutes
  (OPS-N-004).

First checks, in this order: `https://attendo-web-lovat.vercel.app/api/health` (it says `db: "down"`
when Supabase is unreachable or paused; the Keep-alive log says more); Vercel › attendo-web ›
Deployments (did a deployment just go live?); Supabase › the project › Logs; Sentry › Issues;
<https://www.vercel-status.com> and <https://status.supabase.com>.

## 2. Assess

- Pick the severity from the table. Write down when it started and who is affected (everyone, one
  class group, one device type).
- Ask: could anyone have seen, changed or lost someone else's data? If yes, it's SEV1 and
  `data-breach.md` runs alongside this runbook from now on.
- Ask: did it start with a deployment, a migration, a dashboard change, or a free-tier limit
  (`free-tier.md`)? Is the database paused (`supabase-paused.md`)?

## 3. Mitigate

Stop the harm first; the real fix comes in step 5. Pick the first option that works:

1. **Roll back the app.** Vercel › attendo-web › the Production Deployment tile › Instant Rollback.
   On the Hobby plan only the deployment just before the current one is offered. After a rollback
   Vercel stops moving production to new pushes until you promote a deployment (step 5). A
   rollback doesn't undo a migration, and it brings the older version's faults back: read that
   version's record in `docs/releases/` first. From 0.1.1 it means 0.1.0, which can put an email
   and password in the address on a slow connection (SEC-S-024, ADR-0035). From 0.2.0 it means
   0.1.1, which has no marks: a phone can stop syncing there at a mark that got no answer from the
   server or lost to a newer one, and signing out then fails with SYS-900; nothing is lost, and
   the next release goes on from there. A browser that has opened 0.2.0 also keeps its service
   worker, since 0.1.1 has none to take its place: with a connection students see 0.1.1, and the
   copies from 0.2.0 without one, or when a page takes over 3 seconds. A public page comes from its
   copy once more, and signing out leaves the copies, which hold no more of the student than their
   ID. Either way, go forward again as soon as you can.
2. **Take the service worker away** when it does the harm itself (ADR-0036): pages don't open, or
   stay old, in browsers that have been on the site before, while a private window is fine.
   - If the version before had a worker that was fine, roll back first: no more browsers get the
     broken one. Those that have it fetch the fine one when they next open the site, and change to
     it once all their tabs of the site are closed.
   - Then, in `apps/web/serwist.config.ts`, set `SERVED` to `'remove'` and release that as in step
     5, with a changeset. A few seconds after a browser opens any page of the site, this worker takes
     the other's place, deletes its copies of pages and files, and removes itself. The app needs a
     connection from then on. `node scripts/check-service-worker.mjs <address>` says which of the
     two a site serves. The browser tests pass with it too: they take both workers from the build.
   - What a student has marked stays on the device. So never ask students to clear the site's data:
     that would delete what hasn't synced.
   - Set `SERVED` back only with the repaired worker, and as late as you can: a browser that wasn't
     on the site meanwhile still has the broken one, and changes to the repaired one as above.
3. **Turn a feature off.** Each risky feature sits behind a row in `public.feature_flags`
   (`enabled = false`). The console's flag switch arrives with the console; until then, ask Claude
   for the one-line update and run it in Supabase › SQL Editor of that project.
4. **Stop a job.** The jobs run on `pg_cron` (Stage 5; `vercel.json` has no crons). Pause one
   without deleting it: `select cron.alter_job(jobid, active := false) from cron.job where jobname
   = '<job>';` in the project's SQL Editor, and `active := true` to resume it.
5. **Revoke a leaked secret** with `rotate-secrets.md`.
6. **Block abuse.** Vercel › Firewall: Attack Mode for a flood of requests, or an IP block (up to
   10 on Hobby). Suspend a misbehaving account from the console (Stage 4).
7. **Restore data** only when data is lost and nothing else helps: `restore.md` (RTO 4 hours).

## 4. Communicate

- Post a short note on the public status page (UptimeRobot, linked in the footer, OPS-N-003): what
  is affected, what students should do meanwhile (for example "marks saved offline will sync
  later"), and when the next update comes. Plain words, no blame, no stack traces, no names.
- Update it when the state changes, and once more when it's resolved.
- For a personal data breach, the notices to students and the Data Protection Board follow
  `data-breach.md`; the status page note never names the people affected.

## 5. Fix

- A short branch `fix/<topic>` from `main` and a normal pull request: a test that fails before the
  fix and passes after it, a changeset, every gate green (rules 2 and 3 in `CLAUDE.md`). An
  incident is never a reason to skip a test or a check.
- Database changes only as a new migration; never edit an applied one (rule 6).
- Getting the fix to production: since 17 Dec 2026 `main` reaches only staging, because Vercel's
  Production Branch is `production`.
  - Merge a version PR for the patch (`chore(release): X.Y.Z`, ADR-0031), then run the Release
    workflow (15.7). It first spends about 8 minutes on the nightly checks. Then it backs up
    production (16.4), applies its migrations and moves `production`. If you rolled back, Vercel
    keeps the older version until you promote the new production deployment with Manage: do it
    while the workflow waits for the new version, which it does for 15 minutes. Never promote a
    `main` build to production: it would skip the migrations and the backup.
  - Once production has a user (sign-up is open since release 0.1.0), the workflow stops when it
    can't back production up: `attendo-backups` and its token (`restore.md`, One-time setup) have
    to be in place before the first patch after that.
- Then switch flags and paused jobs back on, and watch Sentry and `/api/health` for 30 minutes
  (15.7).

## 6. Postmortem (within 3 days)

Blameless: it asks what let the mistake through, not who made it. Commit it as
`docs/postmortems/YYYY-MM-DD-<short-title>.md` (add `docs/postmortems/` to the `CLAUDE.md` map with
the first one). The repository is public, so a postmortem never holds personal data, a secret, a
user ID or an IP address; details of a breach stay in the offline record (`data-breach.md`).

```markdown
# Postmortem: title (SEVn)
- Date, duration, detected by
## Impact (who, what, how long)
## Timeline (UTC+05:30)
## Root cause
## What went well / what didn't
## Actions (owner, due date, requirement or issue link)
```

Each action becomes an issue or a requirement ID with a test, and the threat model
(`docs/security/threat-model.md`) gets a review-log line if the incident showed a threat it missed.
