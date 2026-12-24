# ADR-0013: Motion modes "Apple" and "None", in a registry open to more modes

- Status: Accepted; for taps and simple state changes, refined by [ADR-0028](0028-css-transitions-from-registry.md)
- Date: 2026-12-10

## Context

The Owner wants motion that feels physical and fluid, in the style of Apple's interfaces, and
wrote rules for it (MOT-U-001 to MOT-U-011, spec 9.8; the `apple-design` skill). Some people need
no motion at all (`prefers-reduced-motion`, WCAG 2.3.3), and others may prefer a different style
later. Motion must also stay cheap on low-end phones (13.4).

## Decision

- `packages/ui/motion/modes.ts` exports `MotionMode = "apple" | "none"` and a map from each mode
  to its `MotionTokens`: `enabled`, the springs `snappy`, `settle` and `release`, `enter` and
  `exit` timings, and `idle` (9.8).
- Apple mode uses the values in the 9.8 table (springs with `visualDuration` 0.25 to 0.3 seconds,
  enter 200 ms ease-out, exit 150 ms ease-in) and follows the eleven rules in 9.8. Where a rule or
  9.7 gives a time of its own, it is a token too: `tab` (120 ms, MOT-U-002), `mark` (100 ms,
  MOT-U-002) and `finish` (600 ms, 9.7).
- None mode sets `enabled: false`: every transition is instant, idle loops and shimmer are off,
  and the View Transitions API isn't used.
- The default is Apple, or None when the device asks for reduced motion, unless the user picked
  Apple explicitly (SET-F-030). The choice is stored in `user_preferences.motion_mode`.
- Components read motion only from the registry. Adding a mode later means adding one entry and
  one option in Settings, with no component changes.
- Motion for React's components are used only as `m.*`, through `LazyMotion` with `domAnimation`
  (3.3), to keep the bundle small. What needs no component, such as the sheet's pull, uses a motion
  value and `animateSingleValue` alone: 18 KB gzipped instead of 46 (Stage 2 TG6). Only
  `transform` (with `translate` and `scale`) and `opacity` animate (13.4). The pinned major is
  15.x, not the 12 in 3.3 ([ADR-0021](0021-pinned-versions.md)).

## Consequences

- One switch turns motion off everywhere, which makes reduced-motion support easy to test.
- New modes cost a registry entry, not a refactor.
- Every animated component must take its values from the tokens, never hard-code durations.
  Storybook's Foundations stories document the tokens of each mode.
- Interruptible, spring-based motion needs Motion values rather than CSS keyframes for interactive
  elements, which is more code than plain CSS transitions.

## Alternatives considered

- CSS transitions only: smaller, but springs, velocity hand-off after a drag and interruption are
  hard to do well.
- Honouring only `prefers-reduced-motion`, with no user setting: users couldn't choose either way.
- More modes at launch (for example "Subtle"): not needed yet, and the registry allows it later.
