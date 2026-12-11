---
paths:
  - 'apps/web/src/server/internal/**'
  - 'apps/web/src/app/api/internal/**'
---

# Internal jobs (the only service-role code)

- This is the only place the Supabase service-role key may be used (0.4 rule 4, 4.6). Nothing
  outside these folders imports from them; Semgrep and review enforce it (SEC-S-011).
- Every file starts with `import 'server-only'` (SEC-S-002). `SUPABASE_SERVICE_ROLE_KEY` and
  `CRON_SECRET` are read from the validated env (`src/lib/env.ts`), never `NEXT_PUBLIC_*`.
- Each job function says in a comment what it does and why it needs the service role, is guarded
  by the cron secret or a staff check, and logs its action to `audit_log` (SEC-S-011).
- Each route is `export const POST = internalJob(name, job)` from `src/server/internal/job.ts`, which
  checks the secret, logs one line with counts and answers SYS-900 when the job throws.
- A refused call (missing, wrong or unconfigured secret) is a 401 with no body, so the answer
  never shows whether a secret is set; the log line's code tells them apart. pg_cron sends no
  cookies and no `Origin`, so SEC-S-010's `Origin` check doesn't apply here: the secret is the
  authentication, and the routes don't read a body until a job needs one.
- Routes `/api/internal/{tick,daily,weekly}`: `POST` only (SEC-S-010), `x-cron-secret` of 32+
  bytes compared in constant time, failing closed when unset (SEC-S-005). The tick runs on the
  Node.js runtime with `maxDuration` 60 (NTF-F-004).
- Each run writes a `job_runs` row: `job`, `started_at`, `finished_at`, `ok`, `counts`,
  `error_code` (OPS-N-004).
- Idempotent: a retried or overlapping run must not duplicate work. Use unique keys with
  `on conflict do nothing`, fixed time windows (tick: fire_at in [now - 2 min, now]) and the
  injected Clock.
- Batch queries; no per-user N+1. The tick finishes in under 10 seconds for 2,000 users
  (PERF-N-012).
- Log counts and error codes only, never personal data (0.4 rule 10).
- Tests: the guard (missing, short, wrong and right secret) and each job's allow and deny cases.
