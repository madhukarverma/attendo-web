# ADR-0030: Component tests render in jsdom

- Status: Accepted
- Date: 2026-12-12

## Context

Spec 14.1 names "Vitest + Testing Library" for UI unit tests (`packages/ui` components and
feature hooks, 70% for features), and 3.3 lists `@testing-library/react` and
`@testing-library/user-event`. Testing Library renders into a DOM, which Node doesn't have, and
3.3 lists no DOM for tests. Stage 1 TG9 tested the UI kit with `react-dom/server` instead, which
can't run a form's handlers. TG8's forms (sign-in, sign-up, password reset, `/verify-email`,
`/welcome`) need their behaviour tested: what they send, which code they show, the Turnstile
token, the one-minute resend wait.

Rule 0.4.5 needs the Owner's approval for a package outside 3.3. Stage 1 TG8 asked on a decision
card; on 12 Dec 2026 the Owner chose "Add jsdom for tests only".

## Decision

- `jsdom` is a dev dependency of `apps/web`, with `@testing-library/dom`, the required peer of
  `@testing-library/react`. Pins in ADR-0021.
- Vitest stays on its Node environment by default. A component test opts in with
  `// @vitest-environment jsdom` on its first line, so server and pure tests keep running in Node,
  where `server-only` code and the real `fetch` behave as in production.
- Pages, real browsers, axe and the content security policy stay with Playwright (14.1).

## Consequences

- jsdom runs only in tests: it isn't in any bundle a browser downloads, and the build doesn't
  read it. No free-tier service is involved (ADR-0002).
- jsdom isn't a browser: no layout, no real CSP, partial form validation. Tests that depend on
  those belong in Playwright. Tests that need to get past the browser's own form checks to reach
  the schema set `novalidate` on the form first.
- Each component test file calls Testing Library's `cleanup` after each test, because Vitest
  runs without globals here.
- `packages/ui` can adopt it the same way when a component gains behaviour worth testing. It did in
  Stage 2 TG6, for the sheet and the menu (`src/components/panels.test.tsx`).

## Alternatives considered

- **happy-dom**: faster, but less complete, and it had sandbox escapes in 2025 (fixed in its
  20.x line). jsdom is Testing Library's reference environment.
- **Vitest browser mode with Playwright**: real browsers, but it needs `@vitest/browser-playwright`
  (also outside 3.3) and a browser download for every unit run.
- **No DOM**: form logic tested as plain functions and the screens only in Playwright. Less
  proof of each form's behaviour, and 14.1's "Testing Library" would go unused.
