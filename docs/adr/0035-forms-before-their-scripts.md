# ADR-0035: Forms work before their scripts load

- Status: Accepted
- Date: 2026-12-24

## Context

A page shows its forms before its scripts arrive: a moment on a fast connection, several seconds
on a crowded hostel network. Until release 0.1.1, every form was a `<form onSubmit>` with
controlled fields, and in that time it had two faults (found on 23 Dec 2026, before anyone had an
account on production):

- A press of its button, or Enter, made the browser send the form by itself, as a GET. The email
  and the password were then in the address, so in the browser's history and in Vercel's request
  log (SEC-S-024).
- React took the fields over without telling their `onChange`. What was typed or ticked by then
  stayed on the screen while the form held empty fields: the right password got AUTH-101, a
  complete sign-up SYS-900, and the help search kept showing every question. A password the
  browser had filled in by itself was lost the same way.

The Owner has asked the Agent to decide technical matters without approval questions, so this ADR
is Accepted on that instruction, as ADR-0034 was. The Owner was told of the fault on 24 Dec 2026.

## Decision

- Every form is the shared `Form` (`apps/web/src/lib/forms/form.tsx`), and a lint rule refuses a
  raw `<form>`.
- Its `action` is a function. For such a form React's server HTML carries an inline script, with
  the request's nonce (SEC-S-028), that holds a press until the form works and then calls the
  action, which submits the form. However often the student pressed by then, it is sent once. A
  later press ends in `onSubmit`, as before. React resets a form after its action; `Form` stops
  that, since it would untick boxes the form still counts as ticked.
- `useEarlyInput` (`use-early-input.ts`, beside it) looks at the fields once, as React takes them
  over, and tells the `onChange` of each one that no longer holds what the server rendered. The
  help search, which is no form, uses it alone.

## Consequences

- An early press counts: the student is signed in as soon as the page can do it. On sign-up and
  "Forgot password" it waits for the bot check too (`useBotCheck`), for up to 10 seconds, and is
  then submitted again with what the fields hold. Until 26 Dec 2026 it got AUTH-108 there, though no
  check had failed.
- React ignores an event that brings no new value, so the hook first sets React's own record of
  the field's last value (`_valueTracker`), which is private. If a React update changes it,
  `form.test.tsx` and the browser tests in `auth.spec.ts` and `public.spec.ts` fail.
- 0.5 KB more JavaScript, gzipped, on each page with a form. `/onboarding` had 0.1 KB of its
  150 KB left (PERF-N-003), so its step 3 became a chunk of its own: 145.7 KB now. If that chunk
  can't load, the step shows SYS-900 and offers to try again.
- Onboarding's subjects step doesn't count what comes before its scripts: a reload starts its
  ticks again from the ones saved on the device (D4), so an early tick is undone, on the screen
  too, and an early press saves nothing.

## Alternatives considered

- `method="post"`: keeps the fields out of the address, but an early press reloads the page and
  empties the form.
- `method="dialog"`: an early press does nothing, but a browser that doesn't know the value sends a
  GET, with the password.
- A button that is disabled until the scripts have loaded: every page would open with a grey
  button.
- Reading the fields from the page on submit instead of from state: a rewrite of every form, and
  the checks shown while typing need the state anyway.
