# 5. Cloudflare: Turnstile only

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md).

## What is used

Only **Turnstile**, the bot check (spec 3, AUTH-F-002, AUTH-F-004). There is no Cloudflare DNS,
proxy, cache, WAF, rate-limit rule, Worker, R2 bucket or Pages project: the site has no custom
domain and is served straight from Vercel. Rate limits are done in the app with Upstash
([07-upstash.md](07-upstash.md)).

## The widgets

- "Attendo", created 12 Dec 2026 in the Owner's main Cloudflare account (an earlier widget in a
  second account was deleted that day). Its hostnames: the production `vercel.app` host and
  `localhost`. Its site key is `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and its secret is
  `TURNSTILE_SECRET_KEY`, in Vercel for Production and Development.
- "Attendo staging", created 23 Dec 2026 in the same account (ADR-0033): Managed, for
  `attendo-staging.vercel.app` only. Its site key is `NEXT_PUBLIC_TURNSTILE_SITE_KEY` for Preview,
  branch `main` only; its secret is Preview's `TURNSTILE_SECRET_KEY`.
- Other preview hosts are new for every deployment and on neither widget, so the widget won't
  render on a PR preview.
- Never give a deployed environment Cloudflare's always-pass test secret: the secret also keys the
  rate-limit hashes (below), which it would make reversible.

## How the app uses it

- The widget loads only on sign-up and "Forgot password"
  (`apps/web/src/features/auth/components/turnstile.tsx`). The CSP allows
  `challenges.cloudflare.com` (`apps/web/src/lib/security/csp.ts`).
- The server checks the token at `https://challenges.cloudflare.com/turnstile/v0/siteverify`
  (`apps/web/src/server/turnstile.ts`). Anything but a clear pass fails closed with AUTH-108: no
  token, a refused one, a token over 2,048 characters, or no answer within 5 seconds.
- `TURNSTILE_SECRET_KEY` also keys the HMAC of the Upstash rate-limit keys (see
  [02-architecture.md](02-architecture.md), link 4).
- Later stages add it to feedback and joining a class group (spec 3).

## Tests and CI

- CI and nightly runs use Cloudflare's documented test site key and a placeholder secret, so no
  real key is needed there.
- Playwright serves a stand-in Turnstile script (`apps/web/e2e/turnstile.ts`) in place of
  Cloudflare's.
- Locally, Cloudflare's documented test keys work (Turnstile docs, "Testing").

## Watch out

When the PR preview check sends the Vercel bypass header, Chrome attaches it to every request the
page makes, including to Cloudflare on pages that load Turnstile. STATUS.md tracks switching to the
bypass cookie or blocking that host.
