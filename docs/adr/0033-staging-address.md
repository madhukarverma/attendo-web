# ADR-0033: Staging lives at attendo-staging.vercel.app, with a Turnstile widget of its own

- Status: Accepted
- Date: 2026-12-23

## Context

Spec 15.4 makes staging "Vercel's stable branch URL for `main`"
(`attendo-web-git-main-madhukarvermas-projects.vercel.app`), a protected preview on the
`attendo-staging` database. Since Vercel's Production Branch became `production` on 17 Dec 2026,
that generated alias has answered 404 `DEPLOYMENT_NOT_FOUND`, though every `main` deployment is
Ready on its own address; a new address per merge is no place for the Owner's acceptance test.

Staging also couldn't take a sign-up. The Turnstile widget allows only production's hostname and
`localhost`, so previews got no token for sign-up or "Forgot password" (AUTH-F-002, AUTH-F-004),
and Supabase's redirect list for `attendo-staging` held only `http://localhost:3000/**`, so an
email link or Google's return couldn't come back to a preview. From 18 Dec 2026 previews used
Cloudflare's always-pass test keys instead. But `TURNSTILE_SECRET_KEY` also keys the HMACs that
name the Upstash rate-limit keys (`apps/web/src/server/services.ts`), which keep IP addresses and
emails out of Upstash (PRV-P-006, SEC-S-024). Under Cloudflare's published test secret, staging's
keys could be reversed by trying every address, and the UAT puts the Owner's own there.

The Owner chose on 18 Dec 2026 to run the Stage 1 UAT on staging rather than production. The Owner
has asked the Agent to decide technical matters without approval questions, so this ADR is
Accepted on that instruction, as ADR-0027 was. The Owner can revisit it at the Stage 1 UAT.

## Decision

- Staging's address is `https://attendo-staging.vercel.app`: a free Vercel domain on the project,
  bound to the `main` branch of the Preview environment, so it always serves the newest `main`
  deployment. It stays behind Vercel Authentication like every preview (SEC-S-019). It replaces
  the generated alias in spec 15.4; that row's database and deploy trigger are unchanged.
- Staging has its own Turnstile widget, "Attendo staging" (Managed, hostname
  `attendo-staging.vercel.app` only), in the same Cloudflare account. Its sitekey is
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` for Preview, branch `main` only, beside the All Environments
  row that keeps the first widget's; its secret is Preview's `TURNSTILE_SECRET_KEY`, which the
  Owner pastes. Production and Development keep the first widget's keys.
- No deployed environment uses Cloudflare's test secret while it keys the rate-limit HMACs: a
  preview or production build that has it fails (`apps/web/src/lib/env-schema.ts`).
- In `attendo-staging`'s Auth URL settings the Site URL is the staging address, and the redirect
  list allows `http://localhost:3000/**`, every preview
  (`https://*-madhukarvermas-projects.vercel.app/**`) and the staging address.

## Consequences

- The Owner tests at one address that follows `main`; a merge reaches it once its build is Ready.
- Staging runs the real bot check, so the UAT covers it, and its rate-limit keys can't be
  reversed. Production's secret stays out of preview builds, which also build every Dependabot
  update and hold the Upstash token that staging and production share.
- Other previews can't render either widget (each has a new hostname), so they can't sign up, as
  before 18 Dec 2026. Only the Owner passes Vercel Authentication, so staging's sign-ups are test
  data on the staging database.
- Spec 15.4 seeds staging with test users too. It has the college pack (`db-staging.yml`) but not
  14.3's users yet: `pnpm seed:test-users` can make them with staging's service-role key, but has
  run only on local stacks so far. So the UAT starts with a sign-up.
- Rotating staging's secret follows `docs/runbooks/rotate-secrets.md`, as production's does.
- Cost: none. A second widget is within Turnstile's free plan, and the Vercel domain is free.
- If Vercel's generated alias for `main` comes back, the domain can stay: both point at the same
  deployment.

## Alternatives considered

- The UAT on production: rejected by the Owner on 18 Dec 2026; production gets its first
  migrations only from release 0.1.0, after the UAT.
- Cloudflare's always-pass test keys on previews (18 to 23 Dec 2026): staging's rate-limit keys
  become reversible, and the UAT never meets the real widget.
- The first widget with the staging hostname added, its secret shared with Preview: no paste, but
  production's secret would sit in every preview build.
- A separate HMAC secret for the rate limits: a variable spec 20.1 doesn't list, set in every
  environment, where the widget needs one secret in one.
- A new address for each merge: the Owner would need a fresh link after every pull request.
