// The motion registry as CSS (spec 9.8, ADR-0013). Simple state changes (a button press, a
// segment moving, a dot growing) run as CSS transitions on transform and opacity, which stay
// interruptible: a new target starts from the current value (MOT-U-009). Their timing comes
// from the registry, never from a number in a component: `springCurve` turns a spring into the
// same curve Motion for React plays (its visualDuration conversion and rest threshold), as a CSS
// linear() easing. Gestures (drags, flicks, swipe cards) use Motion values instead, from the
// first one (Stage 2). None mode gives 0 ms everywhere, and no idle loops.
import type { MotionMode, MotionTokens, SpringToken, TimedToken } from './modes';
import { MOTION_MODES } from './modes';

/** A transition's CSS duration and timing function. */
export interface CssCurve {
  readonly durationMs: number;
  readonly easing: string;
}

const INSTANT: CssCurve = { durationMs: 0, easing: 'linear' };

/** Motion's rest threshold for small values: the curve ends when this little is left. */
const REST_DELTA = 0.005;
const SAMPLES = 30;
const MAX_MS = 2_000;

/** Motion for React's mapping: bounce 0 is critically damped, towards 1 undamped. */
function dampingRatio(bounce: number): number {
  return Math.max(1 - Math.max(bounce, 0), 0.05);
}

/** Position from 0 to 1 of a spring released from rest, `t` seconds in. */
function springPosition(token: SpringToken, t: number): number {
  const zeta = dampingRatio(token.bounce);
  const omega = (2 * Math.PI) / (token.visualDuration * 1.2);
  if (zeta >= 1) return 1 - Math.exp(-omega * t) * (1 + omega * t);
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const decay = Math.exp(-zeta * omega * t);
  return 1 - decay * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t));
}

/** The furthest the spring can still be from its target `t` seconds in. */
function springEnvelope(token: SpringToken, t: number): number {
  const zeta = dampingRatio(token.bounce);
  const omega = (2 * Math.PI) / (token.visualDuration * 1.2);
  if (zeta >= 1) return Math.exp(-omega * t) * (1 + omega * t);
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  return Math.exp(-zeta * omega * t) * Math.hypot(1, (zeta * omega) / damped);
}

const round = (value: number) => Math.round(value * 10_000) / 10_000;

/** A spring token as a CSS duration and linear() easing; instant when it has no duration. */
export function springCurve(token: SpringToken): CssCurve {
  if (!(token.visualDuration > 0)) return INSTANT;
  let ms = 1;
  while (ms < MAX_MS && springEnvelope(token, ms / 1_000) > REST_DELTA) ms += 1;
  const points = Array.from({ length: SAMPLES + 1 }, (_, index) =>
    index === SAMPLES ? 1 : round(springPosition(token, ((ms / 1_000) * index) / SAMPLES)),
  );
  return { durationMs: ms, easing: `linear(${points.join(', ')})` };
}

/** A timed token (enter, exit) as a CSS duration and cubic-bezier(). */
export function timedCurve(token: TimedToken): CssCurve {
  if (!(token.duration > 0)) return INSTANT;
  return {
    durationMs: Math.round(token.duration * 1_000),
    easing: `cubic-bezier(${token.ease.join(', ')})`,
  };
}

/**
 * MOT-U-002: the more often an action is used, the less it animates, so switching tabs doesn't
 * slide: the new page fades in over 120 ms, on the `enter` curve.
 */
const TAB_FADE_MS = 120;

/**
 * The custom properties components read: `--motion-<name>-duration` and `-easing` for snappy,
 * settle, enter and exit, `--motion-tab-duration` for the tab fade (MOT-U-002), and
 * `--motion-idle` (`running` or `paused`) for idle loops and shimmer. Without them (no
 * MotionRoot above), components fall back to instant.
 */
export function motionVariables(tokens: MotionTokens): Record<`--motion-${string}`, string> {
  const curves: Record<string, CssCurve> = {
    snappy: springCurve(tokens.spring.snappy),
    settle: springCurve(tokens.spring.settle),
    enter: timedCurve(tokens.enter),
    exit: timedCurve(tokens.exit),
  };
  const variables: Record<`--motion-${string}`, string> = {
    '--motion-idle': tokens.enabled && tokens.idle ? 'running' : 'paused',
    '--motion-tab-duration': `${String(tokens.enabled ? TAB_FADE_MS : 0)}ms`,
  };
  for (const [name, curve] of Object.entries(curves)) {
    variables[`--motion-${name}-duration`] = `${String(tokens.enabled ? curve.durationMs : 0)}ms`;
    variables[`--motion-${name}-easing`] = curve.easing;
  }
  return variables;
}

/** The variables of a mode, for a style attribute. */
export function motionStyle(mode: MotionMode): Record<`--motion-${string}`, string> {
  return motionVariables(MOTION_MODES[mode]);
}
