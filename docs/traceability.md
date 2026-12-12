# Traceability: requirement ID to tests to stage

Spec 0.3: every test name includes the IDs it proves, and this file maps each ID to those tests and
to the stage that delivered it. `pnpm check:traceability` (`scripts/check-traceability.mjs`, run in
CI) fails when:

- a listed test file has no test whose name contains the ID;
- a listed CI gate's file (a workflow, a Semgrep rule, a config a gate reads) doesn't mention it;
- a row lists nothing and isn't marked "Manual check";
- a test names an ID that has no row here.

A stage can't close with an in-scope ID that has no test, unless its row says "Manual check" and
how the check is made. Spec items without an ID (such as 4.4.3 or 14.3) name their section in the
test instead (clarification m) and aren't listed here.

Stage: the stage that delivered the ID. "(part)" means a later stage finishes it; the note says
which part exists.

## Stage 0: Foundations

| ID | Requirement (short) | Tests | Stage |
|---|---|---|---|
| A11Y-N-001 | WCAG 2.2 AA: axe on every open page in both themes | `apps/web/e2e/smoke.spec.ts` | 0 (part: full audit in 10) |
| A11Y-N-002 | Token contrast test in `packages/ui` | `packages/ui/src/color/contrast.test.ts`, `packages/ui/src/color/oklch.test.ts` | 0 |
| AUTH-F-002 | Sign-up consent: age and terms recorded by the sign-up trigger; display name rules | `supabase/tests/010_profiles.test.sql`, `packages/core/src/auth/display-name.test.ts`, `supabase/tests/060_academics.test.sql` | 1 (part: the trigger, in 0; the name rules, in 1 TG2; `record_consent`, in 1 TG4) |
| DS-U-001 | Concentric radius rule and the design tokens | `packages/ui/src/shape/concentric.test.ts`, `packages/ui/src/tokens.test.ts`, `packages/config/test/tailwind-theme.test.js` | 0 |
| MOT-U-001 | Motion registry: one spring set per mode (9.8) | `packages/ui/src/motion/modes.test.ts` | 0 |
| OPS-N-001 | Sentry: browser and server errors, scrubbed, no replay | `apps/web/src/lib/sentry/options.test.ts`, `apps/web/src/lib/browser-env.test.ts`, `apps/web/src/lib/security/csp.test.ts`, `apps/web/src/server/internal/job.test.ts` | 0 |
| OPS-N-002 | Structured JSON server logs, hashed user ID | `apps/web/src/lib/logger.test.ts` | 0 |
| OPS-N-003 | `/api/health` without secrets | `apps/web/src/server/health.test.ts`, `apps/web/e2e/api.spec.ts`, `supabase/tests/040_flags_jobs_health.test.sql` | 0 (part: UptimeRobot is an Owner step) |
| OPS-N-006 | Free-tier guard and the monthly Vercel usage check | Manual check: reviewer pass on `docs/runbooks/free-tier.md` (TG18); the weekly job gets its test in its stage | 0 (part: the runbook; the weekly job and console page in 9) |
| OPS-N-007 | Keep-alive: each Supabase project runs a query every 3 days | `scripts/test/keep-alive.test.mjs` | 0 |
| PERF-N-002 | Lighthouse mobile 95+ on public pages | `lighthouserc.cjs`, `.github/workflows/preview.yml` | 0 (part: `/app` joins in 1) |
| PERF-N-003 | JavaScript budgets per page (ADR-0026) | `scripts/test/check-bundle-budgets.test.mjs` | 0 |
| PERF-N-010 | React Compiler on | `apps/web/next.config.ts` | 0 |
| PERF-N-014 | knip: no unused files, exports or dependencies | `.github/workflows/ci.yml` | 0 |
| PRV-P-008 | Breach response runbook: contain, assess, notify, record | Manual check: reviewer pass on `docs/runbooks/data-breach.md` (TG18), re-read in Stage 8's PRV-P review | 0 |
| SEC-S-001 | No secrets in code, bundles or history | `scripts/test/check-public-env-leak.test.mjs`, `.github/workflows/ci.yml` | 0 |
| SEC-S-002 | Env validated with Zod; server values never in client code | `apps/web/src/lib/env-schema.test.ts` | 0 |
| SEC-S-003 | RLS on every table, no permissive `true` policy | `supabase/tests/000_rls_coverage.test.sql` | 0 |
| SEC-S-005 | `/console` needs a platform role and `aal2`; internal routes need the cron secret | `apps/web/src/lib/routing/access.test.ts`, `apps/web/src/server/internal/guard.test.ts`, `apps/web/src/server/internal/job.test.ts`, `apps/web/src/lib/env-schema.test.ts`, `apps/web/e2e/api.spec.ts` | 0 (part: MFA enrolment in 4) |
| SEC-S-008 | No string-built SQL, no `EXECUTE` with input | `tools/semgrep/sql.yml`, `scripts/seed/sql.test.ts` | 0 (two Owner-approved exceptions in `scripts/seed`, 1) |
| SEC-S-009 | `dangerouslySetInnerHTML` banned by ESLint | `packages/config/test/eslint.test.js` | 0 |
| SEC-S-010 | CSRF: state-changing routes take only `POST` with JSON and a same `Origin` | `apps/web/e2e/api.spec.ts` | 0 |
| SEC-S-011 | Service-role key only in `server/internal/**` | `tools/semgrep/service-role.yml` | 0 |
| SEC-S-017 | CORS: no wildcard origin | `apps/web/e2e/security.spec.ts` | 0 |
| SEC-S-019 | Previews behind Vercel's protection, staging data only | Manual check: Vercel Standard Protection on previews and the bypass secret only in `preview.yml` (TG14 evidence) | 0 |
| SEC-S-024 | No personal data in logs or Sentry | `apps/web/src/lib/sentry/scrub.test.ts`, `apps/web/src/lib/sentry/options.test.ts` | 0 |
| SEC-S-025 | Error responses carry a code and a generic message only | `apps/web/src/lib/errors.test.ts`, `apps/web/src/app/api/e2e/error/route.test.ts`, `apps/web/src/server/internal/job.test.ts`, `apps/web/e2e/api.spec.ts` | 0 |
| SEC-S-026 | No browser source maps or debug routes in production | `apps/web/e2e/security.spec.ts`, `apps/web/src/lib/security/csp.test.ts` | 0 |
| SEC-S-027 | CI never echoes secrets; build logs reviewed | Manual check: secrets reach steps only through masked env; the first preview's build log is reviewed with the Owner (TG19) | 0 |
| SEC-S-028 | Security headers on every response, CSP with a nonce | `apps/web/e2e/security.spec.ts`, `apps/web/src/lib/security/csp.test.ts`, `apps/web/src/lib/routing/access.test.ts`, `scripts/test/check-headers.test.mjs` | 0 |
| SEC-S-029 | Dependency advisories fail CI; Dependabot weekly | `scripts/test/check-osv.test.mjs`, `.github/workflows/ci.yml` | 0 |
| SEC-S-030 | Threat model, STRIDE per module | Manual check: reviewer pass on `docs/security/threat-model.md` (TG18), updated each stage | 0 |
| SET-F-030 | Motion modes: Apple by default, None for reduced motion | `packages/ui/src/motion/modes.test.ts` | 0 (part: the settings screen in 9) |

## Stage 1: Identity, onboarding, college pack, public landing

Rows appear as each task group lands; "(part)" names what exists so far
(`docs/stages/stage-01-plan.md`).

| ID | Requirement | Tests | Stage |
|---|---|---|---|
| ACAD-F-001 | Multi-institution from day one: no code names a college | `packages/core/src/onboarding/institutions.test.ts`, `packages/core/src/onboarding/subjects.test.ts`, `supabase/tests/060_academics.test.sql` | 1 (part: the core rules, TG2; the pack tables and RLS, TG4) |
| AUTH-F-001 | Sign-up with Google or email and password; password rules and strength | `packages/core/src/auth/password.test.ts` | 1 (part: the password rules, TG2) |
| ONB-F-001 | "Your college": active institutions, a sole one preselected | `packages/core/src/onboarding/institutions.test.ts`, `supabase/tests/060_academics.test.sql` | 1 (part: the core rules, TG2; RLS and `set_academic_context`, TG4) |
| ONB-F-002 | "Your programme and semester": the term a student joins | `packages/core/src/onboarding/institutions.test.ts`, `packages/core/src/onboarding/terms.test.ts`, `supabase/tests/060_academics.test.sql` | 1 (part: the core rules, TG2; `set_academic_context`, TG4) |
| ONB-F-003 | "Your subjects": checklist, electives, custom subjects | `packages/core/src/onboarding/subjects.test.ts` | 1 (part: the core rules, TG2) |
| ONB-F-005 | Onboarding resumes at the same step | `packages/core/src/onboarding/steps.test.ts`, `supabase/tests/060_academics.test.sql`, `supabase/tests/080_sync.test.sql` | 1 (part: the core rules, TG2; the saved step, TG4; `complete_onboarding`, TG5) |
| SEC-S-006 | MFA (TOTP) for all staff; staff sessions expire after 12 hours idle | `supabase/tests/060_academics.test.sql` | 1 (part: pack edits need aal2, TG4; enrolment and the console in 4 and 9) |
| PRV-P-007 | Retention: `sync_applied_ops` kept 30 days (the other retention periods come with their tables) | `supabase/tests/080_sync.test.sql` | 1 (part: `purge_sync_applied_ops`, TG5; the daily job calls it once it has the service role) |
| SEC-S-007 | Input validated with Zod on the client and again on the server | `packages/db/src/schemas/schemas.test.ts`, `packages/sync/src/local-write.test.ts` | 1 (part: synced rows, TG6; forms and server actions from TG7) |
| SEC-S-018 | Rate limits: `sync_push` takes at most 100 ops, `sync_pull` returns at most 500 rows | `supabase/tests/080_sync.test.sql`, `packages/sync/src/push.test.ts` | 1 (part: the sync limits, TG5 and TG6; the Upstash limits, TG7) |
| SEC-S-023 | IDOR: every ID received is checked against ownership or membership by RLS or the RPC | `supabase/tests/060_academics.test.sql`, `supabase/tests/080_sync.test.sql` | 1 (part: `set_academic_context`, TG4; `sync_push`, TG5; each later RPC adds its tests) |

