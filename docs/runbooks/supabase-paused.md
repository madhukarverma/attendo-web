# Runbook: Supabase project paused

Spec 3.2 (free projects pause after 7 days without activity), OPS-N-007 (the keep-alive), Stage 0
TG18. Both projects (attendo-prod and attendo-staging) were paused once already, on 12 December
2026, before the keep-alive existed.

## Why it happens

- Supabase pauses a Free project after a week of low database activity. A few real queries a day
  are enough to keep it awake.
- `.github/workflows/keep-alive.yml` runs every third day at 09:47 IST and makes each project run a
  real query (`scripts/keep-alive.mjs`), so a pause means the keep-alive stopped working.
- **The second trap:** in a public repository, GitHub disables scheduled workflows automatically
  when the repository has had no activity for 60 days
  ([GitHub docs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)).
  Then Keep-alive and Nightly stop, and about a week later both projects pause. This is most likely
  in a long break (exams, semester holidays). The private `attendo-backups` repository isn't
  affected by this rule.

## Keep it from happening

- In a break longer than about 50 days, push any small change to `main` (a STATUS.md note through a
  pull request is enough), or open Actions › Keep-alive and check it says nothing about being
  disabled.
- When GitHub has disabled it: Actions › Keep-alive › **Enable workflow** (and the same for
  Nightly), or `gh workflow enable keep-alive.yml` and `gh workflow enable nightly.yml`. Then Run
  workflow once.
- A failed Keep-alive run sends GitHub's email to whoever last changed its cron line: read it, the
  log says which project failed and why (a missing repository variable, a paused project, a
  changed key).

## Signs it's paused

- Supabase emails that the project is about to pause, or has paused.
- The Keep-alive run is red, and its log says which project failed. (Production's `/api/health`
  answers `db: "down"` until production has its first migrations, so on its own it isn't a sign.)
- The Weekly backup run in `attendo-backups` fails to connect.
- Sign-in fails and pages that read data show errors; marks keep saving offline on the device and
  sync later (from Stage 2).

## Resume it

1. supabase.com › organisation Attendo › the paused project › **Resume project**, and confirm. It
   comes back with its data and settings; it takes a few minutes. A Free project can be resumed
   from the dashboard for up to a year after it paused (checked 12 December 2026,
   [Supabase docs](https://supabase.com/docs/guides/platform/free-project-pausing)).
2. Run Actions › Keep-alive › Run workflow. It should log "database queried" for both projects.
3. Check `/api/health` says `db: "ok"` (production, once it has migrations).
4. Find out why the keep-alive didn't prevent it (the section above) and fix that, or it will
   pause again in a week.
5. If students noticed, post a status page note (`incident.md` step 4). A production pause is SEV1
   while it lasts (site down for data), SEV3 for staging.

Jobs that should have run while it was paused (Stage 5 reminders, the daily jobs) didn't run;
Stage 5's plan says how the next tick catches up, and its runbook section belongs here.

## Past the dashboard's window

Backups fail while a project is paused and their artifacts expire after 30 days, so a long pause
can leave no backup to restore: resume within days, not months.

If a project can no longer be resumed from the dashboard, create a new Free project in
`ap-south-1`, apply the migrations, and load the latest backup with `restore.md` if one is left.
Then point everything at the new project (`rotate-secrets.md` has each place):

- Vercel: `NEXT_PUBLIC_SUPABASE_URL`, the publishable key, the secret key;
- GitHub: the `SUPABASE_*_URL` and `SUPABASE_*_PUBLISHABLE_KEY` variables (Keep-alive), and the
  environment's `SUPABASE_DB_URL` and `SUPABASE_ACCESS_TOKEN`;
- `attendo-backups`: `PROD_SUPABASE_DB_URL` or `STAGING_SUPABASE_DB_URL`;
- the new project's Auth settings: Site URL and redirect URLs, the Google provider (and the new
  callback in Google Cloud), custom SMTP;
- the new project's Vault: `CRON_SECRET` (from Stage 5).
