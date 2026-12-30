# Runbook: backups and the restore drill

Spec 16.4 (RPO 7 days, 24 hours before releases; RTO 4 hours), Stage 0 TG16, decision D3 option 2.
Drills happen at Stage 0 and Stage 10, into a local database only.

## How backups work

- `.github/workflows/backup-reusable.yml` (this repo) dumps one database with the `pg_dump` that
  matches its major version and pipes each dump through `gzip` into `age -r <public key>` (age
  1.4.0, ADR-0021). Two encrypted files per run: `...-schema.sql.gz.age` (the app's schemas) and
  `...-data.sql.gz.age` (the app's data and `auth`, so users too). Only sizes and SHA-256
  checksums reach the log.
- Not in the backup: Storage files (avatars) and Storage's tables, because the files don't live in
  Postgres and the buckets come from the migrations; after a real restore, avatars show the
  default until users upload them again. Nor `cron`, `net`, `pgmq` or `supabase_functions`: jobs,
  queues and hooks come from the migrations, and the rest is transient. So the data loads into a
  freshly migrated database without clashing.
- The private repository `attendo-backups` calls it every week, so the artifacts (30 days) are
  visible only to the Owner. The private key lives offline on the Owner's USB drive; CI only ever
  has the public key.
- Never call the reusable workflow from `attendo-web` itself: it is public, so anyone signed in to
  GitHub could download the artifact (D3). The same holds for the extra backup before a
  destructive migration (16.4): the Release workflow (Stage 1) dispatches `attendo-backups`'
  workflow instead of calling this one.

## One-time setup (Owner)

1. On your own computer, with age 1.4.0 (https://github.com/FiloSottile/age/releases):
   `age-keygen -o attendo-backup.key`. It makes a post-quantum hybrid key by default; its public key
   starts `age1pq1` and is about 1,950 characters long, which the workflow accepts (so is a classic
   `age1...` key from `-pq=false`). Move `attendo-backup.key` to the USB drive (never to cloud
   storage), and copy the public key it prints.
2. Create the private repository `attendo-backups` (no template, no README needed).
3. In `attendo-backups` › Settings › Secrets and variables › Actions:
   - variable `BACKUP_AGE_PUBLIC_KEY` = the public key;
   - secret `PROD_SUPABASE_DB_URL` = production's **Session pooler** connection string (Supabase ›
     Connect; the direct address is IPv6-only and GitHub's runners have no IPv6), with the
     database password filled in;
   - secret `STAGING_SUPABASE_DB_URL` = the same for staging (used by the drill).
4. Add `.github/workflows/backup.yml` to `attendo-backups`, pinning the reusable workflow to the
   reviewed commit of `main` you want (update the SHA when this file changes):

```yaml
name: Weekly backup
on:
  schedule:
    - cron: '30 21 * * 6' # Sunday 03:00 IST
  workflow_dispatch:
    inputs:
      environment:
        type: choice
        options: [production, staging]
        default: production
permissions:
  contents: read
jobs:
  production:
    if: github.event_name == 'schedule' || inputs.environment == 'production'
    uses: madhukarverma/attendo-web/.github/workflows/backup-reusable.yml@<commit SHA>
    with:
      environment: production
      age-recipient: ${{ vars.BACKUP_AGE_PUBLIC_KEY }}
    secrets:
      SUPABASE_DB_URL: ${{ secrets.PROD_SUPABASE_DB_URL }}
  staging:
    if: github.event_name == 'workflow_dispatch' && inputs.environment == 'staging'
    uses: madhukarverma/attendo-web/.github/workflows/backup-reusable.yml@<commit SHA>
    with:
      environment: staging
      age-recipient: ${{ vars.BACKUP_AGE_PUBLIC_KEY }}
    secrets:
      SUPABASE_DB_URL: ${{ secrets.STAGING_SUPABASE_DB_URL }}
```

5. Before the first release after production has users (16.4): the Release workflow asks this
   workflow for a production backup and waits for it, with a token that can do only that.
   GitHub › Settings › Developer settings › Fine-grained tokens › Generate new token: resource
   owner you, expiry one year, "Only select repositories" with `attendo-backups` alone, repository
   permission Actions: Read and write
   ([a form with all but the repository filled in](https://github.com/settings/personal-access-tokens/new?name=attendo-backups-dispatch&target_name=madhukarverma&expires_in=365&actions=write)).
   Save it in `attendo-web` › Settings › Environments ›
   `production` as the secret `BACKUPS_DISPATCH_TOKEN` (`rotate-secrets.md`). A dry run of the
   Release workflow checks it works.

## The restore drill (Stage 0 and Stage 10)

Write down the start time; the target is under 4 hours from "decide to restore" to "checked".

1. Staging has its migrations (TG9 Owner step), and Supabase › Authentication › Users has one test
   user `drill@example.com` in staging.
2. In `attendo-backups` › Actions › Weekly backup › Run workflow, pick `staging`. Download the
   artifact when it finishes; check the two SHA-256 values against the run log (`sha256sum`).
3. Decrypt locally, never in the cloud:
   `age -d -i <USB>/attendo-backup.key attendo-staging-<stamp>-data.sql.gz.age | gunzip > data.sql`
4. Start a clean local database with the migrations and no seed data:
   `pnpm exec supabase start`, then `pnpm exec supabase db reset --no-seed`.
5. Load the data with triggers off for the load (it is one transaction, so it all lands or
   nothing does):
   `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" --single-transaction
   --variable ON_ERROR_STOP=1 --command 'SET session_replication_role = replica' --file data.sql`
6. Check, and record each result in `docs/stages/stage-00-evidence.md`:
   - row counts per table match the staging dashboard;
   - `drill@example.com` is in `auth.users` and has its `public.profiles` row;
   - row-level security holds on the restored rows: run the block below in `psql`. `seen` for
     `profiles` is 1 and `others` is 0 on every line. It proves something only if the row counts
     above include other users' rows. Not `supabase test db`: it needs an empty database, so its
     counting checks fail on restored rows, and CI runs it on every pull request.
   - the timings of each step.

   ```sql
   begin;
   select set_config('request.jwt.claims',
     json_build_object('sub', id, 'role', 'authenticated')::text, true)
     from auth.users where email = 'drill@example.com';
   set local role authenticated;
   select 'profiles' as what, count(*) as seen,
     count(*) filter (where id <> auth.uid()) as others from public.profiles
   union all select 'subjects', count(*), count(*) filter (where user_id <> auth.uid())
     from public.subjects
   union all select 'marks', count(*), count(*) filter (where user_id <> auth.uid())
     from public.attendance_marks;
   rollback;
   ```

7. Delete `data.sql` and the downloaded files (`shred -u` where available). Stop the stack with
   `pnpm exec supabase stop --no-backup`.

## Restoring production for real

Same steps 2 to 6 (your own account's email in step 6's query) against a new or reset Supabase project instead of the local stack: apply the
migrations first (`supabase db push`), then load the data file with step 5's command and the new
project's session pooler address. The schema file is for checking that the migrations match what
production ran; if they differ, load the schema file into an empty project instead of the
migrations. Then point Vercel's `NEXT_PUBLIC_SUPABASE_*` values at the restored project.
