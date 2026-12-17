# ADR-0032: Pages are not cross-origin isolated, and WebKit's notice about it is expected

- Status: Accepted
- Date: 2026-12-17

## Context

SEC-S-028 puts `Cross-Origin-Opener-Policy: same-origin` on every response
(`apps/web/src/lib/security/headers.ts`, checked by `scripts/check-headers.mjs`). PUB-N-012 wants
no console errors or warnings on the public pages and the main app screens; since Stage 1 TG15 the
page checks (`watchConsole` in `apps/web/e2e/page-checks.ts`) fail on warnings as well as errors.

Recent WebKit, which Playwright 1.66 runs and Safari builds on, warns when a page sends a
cross-origin opener or embedder policy but isn't cross-origin isolated, and names the first thing
missing. For Attendo that is: "This document is not cross-origin isolated because the
Cross-Origin-Embedder-Policy header is missing (it must be 'require-corp')". The WebKit runs of the
end-to-end set see it after a second page load in the same tab.

Isolation needs `Cross-Origin-Embedder-Policy: require-corp`. Every cross-origin script, image
or frame must then opt in from its own host, and a cross-origin frame must send the header itself.
Turnstile loads a script and a frame from challenges.cloudflare.com on sign-up and "Forgot
password" (PERF-N-015), which Attendo can't change, and WebKit doesn't support the
`credentialless` value that would relax this. Attendo uses nothing that needs isolation, such as
`SharedArrayBuffer` or precise timers.

The Owner has asked the Agent to decide technical matters without approval questions, so this
ADR is Accepted on that instruction, as ADR-0027 was. The Owner can revisit it at the Stage 1 UAT.

## Decision

- Keep `Cross-Origin-Opener-Policy: same-origin` and send no `Cross-Origin-Embedder-Policy`.
- The page checks allow exactly that WebKit message, word for word, and fail on every other
  warning or error, in every browser.
- Revisit if a feature needs isolation, or if Turnstile's frame works under `require-corp`.

## Consequences

- Safari's console shows this one notice on Attendo's pages; Chromium shows nothing. PUB-N-012
  holds for everything else, in all four Playwright projects.
- If WebKit rewords the notice, the page checks fail until the allowed text is updated: a change
  in what WebKit reports gets looked at instead of passing unseen.
- No new header, so nothing changes for Turnstile, Supabase, Sentry or Google sign-in.

## Alternatives considered

- **`Cross-Origin-Embedder-Policy: require-corp` everywhere**: isolation, but Turnstile's frame
  would be blocked, and every later cross-origin image, script or frame would need its host's
  opt-in.
- **The embedder policy only on pages without Turnstile**: two header sets to keep apart, and
  sign-up and "Forgot password" would still show the notice.
- **Dropping the opener policy**: no notice, but it breaks SEC-S-028 and weakens the protection
  against other windows reaching ours.
- **Ignoring every WebKit warning**: hides real ones.
