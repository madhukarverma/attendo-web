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
| A11Y-N-001 | WCAG 2.2 AA: axe on every open page in both themes | `apps/web/e2e/smoke.spec.ts`, `packages/ui/e2e/stories.spec.ts`, `packages/ui/src/components/components.test.tsx`, `apps/web/e2e/auth.spec.ts`, `apps/web/e2e/shell.spec.ts`, `apps/web/src/app/app/_components/app-shell.test.tsx` | 0 (part: every component story in both themes, Stage 1 TG9; the app shell's keyboard order and axe at both breakpoints, TG10; full audit in 10) |
| A11Y-N-002 | Token contrast test in `packages/ui` | `packages/ui/src/color/contrast.test.ts`, `packages/ui/src/color/oklch.test.ts` | 0 |
| AUTH-F-002 | Sign-up consent: age and terms recorded by the sign-up trigger; display name rules; Turnstile | `supabase/tests/010_profiles.test.sql`, `packages/core/src/auth/display-name.test.ts`, `supabase/tests/060_academics.test.sql`, `apps/web/src/features/auth/server/sign-up.test.ts`, `apps/web/src/features/auth/server/consent.test.ts`, `apps/web/src/server/turnstile.test.ts`, `apps/web/src/features/auth/components/sign-up-form.test.tsx`, `apps/web/src/features/auth/components/recovery-forms.test.tsx`, `apps/web/src/features/auth/components/widgets.test.tsx`, `apps/web/src/features/auth/components/screens.test.tsx`, `apps/web/src/features/auth/schemas.test.ts` | 1 (part: the trigger, in 0; the name rules, in 1 TG2; `record_consent`, in 1 TG4; the sign-up and consent actions with Turnstile, in 1 TG7; the screens and `/welcome`, in 1 TG8) |
| DS-U-001 | Concentric radius rule and the design tokens | `packages/ui/src/shape/concentric.test.ts`, `packages/ui/src/tokens.test.ts`, `packages/config/test/tailwind-theme.test.js` | 0 |
| MOT-U-001 | Motion registry: one spring set per mode (9.8) | `packages/ui/src/motion/modes.test.ts`, `packages/ui/src/motion/css.test.ts`, `packages/ui/e2e/stories.spec.ts` | 0 (part: the registry as CSS curves and the toast timing, Stage 1 TG9) |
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
| SEC-S-026 | No browser source maps or debug routes in production | `apps/web/e2e/security.spec.ts`, `apps/web/src/lib/security/csp.test.ts`, `apps/web/src/app/e2e/shell/page.test.tsx` | 0 |
| SEC-S-027 | CI never echoes secrets; build logs reviewed | Manual check: secrets reach steps only through masked env; the first preview's build log is reviewed with the Owner (TG19) | 0 |
| SEC-S-028 | Security headers on every response, CSP with a nonce | `apps/web/e2e/security.spec.ts`, `apps/web/src/lib/security/csp.test.ts`, `apps/web/src/lib/routing/access.test.ts`, `scripts/test/check-headers.test.mjs` | 0 |
| SEC-S-029 | Dependency advisories fail CI; Dependabot weekly | `scripts/test/check-osv.test.mjs`, `.github/workflows/ci.yml` | 0 |
| SEC-S-030 | Threat model, STRIDE per module | Manual check: reviewer pass on `docs/security/threat-model.md` (TG18), updated each stage | 0 |
| SET-F-030 | Motion modes: Apple by default, None for reduced motion | `packages/ui/src/motion/modes.test.ts`, `packages/ui/src/motion/css.test.ts`, `packages/ui/e2e/stories.spec.ts`, `packages/ui/src/components/components.test.tsx` | 0 (part: None mode in the components, Stage 1 TG9; the settings screen in 9) |

## Stage 1: Identity, onboarding, college pack, public landing

Rows appear as each task group lands; "(part)" names what exists so far
(`docs/stages/stage-01-plan.md`).

| ID | Requirement | Tests | Stage |
|---|---|---|---|
| ACAD-F-001 | Multi-institution from day one: no code names a college | `packages/core/src/onboarding/institutions.test.ts`, `packages/core/src/onboarding/subjects.test.ts`, `supabase/tests/060_academics.test.sql`, `apps/web/src/features/onboarding/queries.test.ts` | 1 (part: the core rules, TG2; the pack tables and RLS, TG4; onboarding lists colleges from the data, TG11) |
| AUTH-F-001 | Sign-up with Google or email and password; password rules and strength | `packages/core/src/auth/password.test.ts`, `apps/web/src/features/auth/server/sign-up.test.ts`, `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/server/pwned-passwords.test.ts`, `apps/web/src/features/auth/components/sign-up-form.test.tsx`, `apps/web/src/features/auth/components/widgets.test.tsx`, `apps/web/src/features/auth/components/screens.test.tsx`, `apps/web/src/features/auth/components/sign-in-form.test.tsx`, `apps/web/src/features/auth/schemas.test.ts`, `apps/web/e2e/auth.spec.ts` | 1 (part: the password rules, TG2; the email sign-up action and the leaked-password check (D1), TG7; Google, the strength meter and the screens, TG8) |
| AUTH-F-003 | Email accounts verify first; "Resend email" 1 per minute and 5 per day | `apps/web/src/features/auth/server/sign-in.test.ts`, `apps/web/src/features/auth/server/verification.test.ts`, `apps/web/src/features/auth/server/callback.test.ts`, `apps/web/src/server/rate-limit.test.ts`, `apps/web/src/features/auth/components/recovery-forms.test.tsx`, `apps/web/e2e/auth.spec.ts` | 1 (part: the server actions and the link handler, TG7; `/verify-email`, TG8; custom SMTP is an Owner step) |
| AUTH-F-004 | Password reset: Turnstile, no enumeration, rules of AUTH-F-001, other sessions signed out | `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/features/auth/server/callback.test.ts`, `apps/web/src/features/auth/components/recovery-forms.test.tsx`, `apps/web/src/features/auth/components/screens.test.tsx`, `apps/web/e2e/auth.spec.ts` | 1 (part: the server actions, TG7; the screens, TG8; the 1-hour single-use link is a Supabase setting) |
| AUTH-F-005 | Sessions: cookies Secure and SameSite=Lax, 30 days sliding (D2), readable by the browser client (ADR-0029) | `apps/web/src/lib/supabase/cookies.test.ts`, `apps/web/src/lib/supabase/proxy.test.ts`, `apps/web/src/lib/supabase/server.test.ts`, `apps/web/src/lib/supabase/browser.test.ts` | 1 (part: the cookie options, TG7; refresh-token rotation is a Supabase setting) |
| AUTH-F-006 | Sign out, and sign out everywhere | `apps/web/src/features/auth/server/sign-out.test.ts` | 1 (part: the server actions, TG7; the buttons in Settings, TG12) |
| AUTH-F-008 | Errors use AUTH-1xx; never reveal whether an email has an account | `apps/web/src/features/auth/server/sign-up.test.ts`, `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/features/auth/server/sign-in.test.ts`, `apps/web/src/features/auth/server/verification.test.ts`, `apps/web/src/lib/errors.test.ts`, `apps/web/src/features/auth/components/sign-in-form.test.tsx`, `apps/web/src/features/auth/components/sign-up-form.test.tsx`, `apps/web/src/features/auth/components/widgets.test.tsx`, `apps/web/src/features/auth/components/screens.test.tsx`, `apps/web/e2e/auth.spec.ts` | 1 (part: the codes and the server actions, TG7; the screens, TG8) |
| AUTH-F-009 | Email auth runs as server actions; Google returns to `/auth/callback` | `apps/web/src/features/auth/server/actions.test.ts`, `apps/web/src/features/auth/server/sign-in.test.ts`, `apps/web/src/features/auth/server/callback.test.ts`, `apps/web/src/features/auth/components/sign-in-form.test.tsx`, `apps/web/src/features/auth/components/widgets.test.tsx` | 1 (part: the actions and the callback, TG7; the Google button, TG8) |
| ONB-F-001 | "Your college": active institutions, a sole one preselected | `packages/core/src/onboarding/institutions.test.ts`, `supabase/tests/060_academics.test.sql`, `apps/web/src/features/onboarding/queries.test.ts`, `apps/web/src/features/onboarding/server/steps.test.ts`, `apps/web/src/features/onboarding/components/onboarding.test.tsx` | 1 (the core rules, TG2; RLS and `set_academic_context`, TG4; the step, TG11) |
| ONB-F-002 | "Your programme and semester": the term a student joins | `packages/core/src/onboarding/institutions.test.ts`, `packages/core/src/onboarding/terms.test.ts`, `supabase/tests/060_academics.test.sql`, `apps/web/src/features/onboarding/queries.test.ts`, `apps/web/src/features/onboarding/server/steps.test.ts`, `apps/web/src/features/onboarding/components/onboarding.test.tsx` | 1 (the core rules, TG2; `set_academic_context`, TG4; the step, TG11) |
| ONB-F-003 | "Your subjects": checklist, electives, custom subjects | `packages/core/src/onboarding/subjects.test.ts`, `apps/web/src/features/onboarding/queries.test.ts`, `apps/web/src/features/onboarding/subject-store.test.ts`, `apps/web/src/features/onboarding/components/onboarding.test.tsx` | 1 (the core rules, TG2; the step, saved through the sync engine, TG11) |
| ONB-F-004 | "Your class group" (optional) | `apps/web/src/features/onboarding/components/onboarding.test.tsx` | 1 (part: the step finishes onboarding, TG11; join and create arrive with groups, Stage 4) |
| ONB-F-005 | Onboarding resumes at the same step | `packages/core/src/onboarding/steps.test.ts`, `supabase/tests/060_academics.test.sql`, `supabase/tests/080_sync.test.sql`, `apps/web/src/features/onboarding/queries.test.ts`, `apps/web/src/features/onboarding/subject-store.test.ts`, `apps/web/src/features/onboarding/components/onboarding.test.tsx` | 1 (the core rules, TG2; the saved step, TG4; `complete_onboarding`, TG5; the screens and kept ticks, TG11; the journey with a reload, TG15) |
| MOT-U-002 | Switching tabs: no slide, a 120 ms fade | `packages/ui/src/motion/css.test.ts`, `apps/web/src/app/app/_components/app-shell.test.tsx` | 1 (the app shell, TG10) |
| MOT-U-005 | Primary buttons squash on press (9.5): down 3 px onto the pressed shadow | `packages/ui/e2e/stories.spec.ts` | 1 (part: the button, TG9; mascots squash on landing with their stages) |
| MOT-U-009 | Every animation can be interrupted and continues from its current value | `packages/ui/src/motion/css.test.ts`, `packages/ui/e2e/stories.spec.ts` | 1 (part: CSS transitions from the registry, TG9, ADR-0028; Motion values for gestures in 2) |
| SET-F-010 | Themes: Light, Dark, Match device (`system` follows the device live) | `packages/ui/src/theme/resolve-theme.test.ts`, `apps/web/src/features/auth/components/widgets.test.tsx` | 1 (part: the rule, TG9; the settings screen, TG12; the extra themes in 9) |
| SEC-S-004 | Every server action, route handler and RPC re-checks identity and permission | `apps/web/src/features/auth/server/consent.test.ts`, `apps/web/src/features/auth/server/sign-in.test.ts` | 1 (part: the consent action relies on `record_consent`'s own check, TG7; each later action adds its tests) |
| SEC-S-006 | MFA (TOTP) for all staff; staff sessions expire after 12 hours idle | `supabase/tests/060_academics.test.sql` | 1 (part: pack edits need aal2, TG4; enrolment and the console in 4 and 9) |
| PRV-P-002 | Notice and consent at sign-up, recorded with the terms version | `apps/web/src/features/auth/server/consent.test.ts`, `apps/web/src/features/auth/components/sign-up-form.test.tsx`, `apps/web/src/features/auth/components/recovery-forms.test.tsx` | 1 (part: the consent action records `TERMS_VERSION`, TG7; the notice on the screens, TG8) |
| PRV-P-007 | Retention: `sync_applied_ops` kept 30 days (the other retention periods come with their tables) | `supabase/tests/080_sync.test.sql` | 1 (part: `purge_sync_applied_ops`, TG5; the daily job calls it once it has the service role) |
| SEC-S-007 | Input validated with Zod on the client and again on the server | `packages/db/src/schemas/schemas.test.ts`, `packages/sync/src/local-write.test.ts`, `apps/web/src/features/auth/server/sign-up.test.ts`, `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/features/auth/server/verification.test.ts`, `apps/web/src/features/auth/schemas.test.ts`, `apps/web/src/features/onboarding/server/steps.test.ts`, `apps/web/src/features/onboarding/components/onboarding.test.tsx` | 1 (part: synced rows, TG6; the auth server actions, TG7; the forms, TG8, which load the schemas after the page; onboarding steps 1 and 2, TG11) |
| PERF-N-015 | Third-party scripts: only Turnstile, on the pages that need it, and Vercel Analytics | `apps/web/e2e/security.spec.ts` | 1 (part: Turnstile only on sign-up and "Forgot password", TG8; Vercel Analytics is not added yet) |
| SEC-S-014 | Reset and verification links: single use, 1 hour, no enumeration, rate limited | `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/features/auth/server/callback.test.ts` | 1 (part: the server side, TG7; the end-to-end check needs Supabase Auth with SMTP, an Owner step) |
| SEC-S-015 | Sessions: invalidated on password change and "sign out everywhere" | `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/features/auth/server/sign-out.test.ts` | 1 (part: the server actions, TG7; the end-to-end check, TG15) |
| SEC-S-018 | Rate limits: the sync caps, and the Upstash limits on sign-in, sign-up, reset and resend | `supabase/tests/080_sync.test.sql`, `packages/sync/src/push.test.ts`, `apps/web/src/server/rate-limit.test.ts`, `apps/web/src/server/request-info.test.ts`, `apps/web/src/features/auth/server/sign-in.test.ts`, `apps/web/src/features/auth/server/sign-up.test.ts`, `apps/web/src/features/auth/server/password.test.ts`, `apps/web/src/features/auth/server/verification.test.ts` | 1 (part: the sync limits, TG5 and TG6; the auth limits, TG7; group join, feedback and iCal with their stages) |
| SEC-S-023 | IDOR: every ID received is checked against ownership or membership by RLS or the RPC | `supabase/tests/060_academics.test.sql`, `supabase/tests/080_sync.test.sql` | 1 (part: `set_academic_context`, TG4; `sync_push`, TG5; each later RPC adds its tests) |

