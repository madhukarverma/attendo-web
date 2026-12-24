# ADR-0028: Simple state changes are CSS transitions timed from the motion registry

- Status: Accepted
- Date: 2026-12-12

## Context

Stage 1 TG9 builds the 9.6 components. Their motion is small: a button pressing down 3 px
(MOT-U-005), the segmented control's pill sliding on the `snappy` spring, a toast appearing on
`enter`, a skeleton shimmer. ADR-0013 expected Motion for React for interactive elements, so that
every animation can be interrupted and continue from its current value (MOT-U-009), and kept
"CSS transitions only" as a rejected alternative because springs, velocity after a drag and
interruption are hard to do well in CSS.

Two things changed since ADR-0013. Browsers now take a `linear()` easing with many points, which
draws a spring exactly (Motion's own CSS output uses it). And PERF-N-003 holds public pages to
150 KB of gzipped first-load JavaScript, of which Next.js and React already use 137.5 KB
(ADR-0026); the auth pages (TG8) are public and use these components, so Motion's runtime on them
would leave little room for anything else.

A CSS transition that is interrupted starts again from the element's current value, so the pill
never jumps (MOT-U-009). What it doesn't carry is velocity, which matters only after a drag or a
flick.

MOT-U-009 named its mechanism ("Motion values, no CSS keyframes for interactive elements"), so this
reading changed how the spec is met: it was Stage 1 clarification o, asked on a decision card on
12 Dec 2026. The Owner chose "CSS from the motion registry" the same day, and spec 9.8's MOT-U-009
now says taps and toggles use CSS transitions timed from the registry and gestures use Motion
values.

## Decision

- `packages/ui/src/motion/css.ts` turns each registry spring into a CSS `linear()` curve of 30
  points with the same maths as Motion for React (damping ratio `1 - bounce`, kept between 0.05
  and 1, natural frequency
  `2π / (1.2 × visualDuration)`, done when within 0.005 of the target), and each timed token into
  its `cubic-bezier`. `MotionRoot` sets them as `--motion-*` variables; `components.css` uses only
  those. None mode sets every duration to 0 ms and pauses loops, as does a page without a
  `MotionRoot`.
- Taps and state changes (press, select, appear) use these CSS transitions. Interactive elements
  never use CSS keyframes; keyframes are only for idle loops (spinner, shimmer), which the
  registry turns on or off. So toasts have no swipe to dismiss (sonner's swipe-out is keyframes);
  they leave on their own or through their action.
- Gestures (drag, swipe, sheets, from Stage 2) use Motion for React and its Motion values, as
  ADR-0013 says, because they need the gesture's velocity.
- A panel that a finger can move, the sheet (Stage 2 TG6), uses both: CSS transitions of
  `translate`, `scale` and `opacity` bring it and take it away, as for any other appearance, and a
  Motion value on `transform` adds the finger's pull to them. The browser adds the two up, so either
  can start while the other runs, and neither jumps. Motion computes nothing until a finger comes.
  With `m.*` components the whole sheet weighed 66 KB gzipped, more than a route may add
  (PERF-N-003: 60 KB); with the value alone (ADR-0013) it is 38 KB.

## Consequences

- No motion JavaScript on public pages; the components' motion costs only CSS.
- The registry stays the single source: changing a token changes both the CSS curves and, later,
  Motion's springs. `css.test.ts` checks the curves against the tokens (snappy looks done by
  250 ms, settle by 300 ms, release overshoots, None is instant), and the story checks interrupt
  the pill mid-slide in a browser (MOT-U-009).
- An interrupted CSS transition restarts with zero velocity. For taps that is invisible; anything
  where velocity shows moves to Motion.

## Alternatives considered

- Motion for React for every component now (`LazyMotion` with `m.*`): one way to animate, but its
  runtime would sit on every public page from TG8 on, to animate a 3 px press.
- The Web Animations API by hand: interruptible too, but more code than CSS transitions and no
  gain for these cases.
