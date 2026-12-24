// The motion registry (spec 9.8, ADR-0013). Components read motion only from here: adding a mode
// later means one entry in MOTION_MODES and one option in Settings, with no component changes.
// Values are plain data in the shape Motion for React takes, so this file needs no dependency.

/** A spring in Motion for React's terms: it settles in about `visualDuration` seconds. */
export interface SpringToken {
  readonly type: 'spring';
  /** Seconds. */
  readonly visualDuration: number;
  /** 0 is no overshoot. */
  readonly bounce: number;
}

/** A timed transition: `duration` in seconds and a cubic-bezier `ease`. */
export interface TimedToken {
  readonly duration: number;
  readonly ease: readonly [number, number, number, number];
}

export interface MotionTokens {
  /** False turns every transition into an instant change. */
  readonly enabled: boolean;
  readonly spring: {
    /** Toggles, segment changes, sheet snap. */
    readonly snappy: SpringToken;
    /** Cards and lists settling, progress fills. */
    readonly settle: SpringToken;
    /** Only after a drag or flick, started with the gesture's velocity. */
    readonly release: SpringToken;
  };
  /** Things appearing. */
  readonly enter: TimedToken;
  /** Things leaving. */
  readonly exit: TimedToken;
  /** Switching tabs (MOT-U-002): the new page fades in, briefly, and never slides. */
  readonly tab: TimedToken;
  /** Marking attendance (MOT-U-002): the button's colour. Its check icon pops on `snappy`. */
  readonly mark: TimedToken;
  /** The onboarding finish (9.7), played once: the exception that MOT-U-001's 300 ms names. */
  readonly finish: TimedToken;
  /** Idle loops and shimmer. */
  readonly idle: boolean;
}

/** The modes Settings offers (SET-F-030). */
export const MOTION_MODE_NAMES = ['apple', 'none'] as const;

export type MotionMode = (typeof MOTION_MODE_NAMES)[number];

const INSTANT_SPRING: SpringToken = { type: 'spring', visualDuration: 0, bounce: 0 };
const INSTANT: TimedToken = { duration: 0, ease: [0, 0, 1, 1] };

/** Every mode's tokens. Apple is the 9.8 table; None makes everything instant. */
export const MOTION_MODES: Readonly<Record<MotionMode, MotionTokens>> = {
  apple: {
    enabled: true,
    spring: {
      snappy: { type: 'spring', visualDuration: 0.25, bounce: 0 },
      settle: { type: 'spring', visualDuration: 0.3, bounce: 0 },
      release: { type: 'spring', visualDuration: 0.3, bounce: 0.15 },
    },
    enter: { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] },
    exit: { duration: 0.15, ease: [0.4, 0, 1, 1] },
    tab: { duration: 0.12, ease: [0.2, 0.8, 0.2, 1] },
    mark: { duration: 0.1, ease: [0.2, 0.8, 0.2, 1] },
    finish: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] },
    idle: true,
  },
  none: {
    enabled: false,
    spring: { snappy: INSTANT_SPRING, settle: INSTANT_SPRING, release: INSTANT_SPRING },
    enter: INSTANT,
    exit: INSTANT,
    tab: INSTANT,
    mark: INSTANT,
    finish: INSTANT,
    idle: false,
  },
};

/**
 * The mode to use (SET-F-030). A choice the user made always wins. With no choice, it's Apple,
 * or None when the device asks for reduced motion (`prefers-reduced-motion: reduce`).
 */
export function resolveMotionMode(
  choice: MotionMode | null | undefined,
  prefersReducedMotion: boolean,
): MotionMode {
  if (choice !== null && choice !== undefined) return choice;
  return prefersReducedMotion ? 'none' : 'apple';
}

/** The tokens for a choice and the device setting: `resolveMotionMode`, then the registry. */
export function motionTokens(
  choice: MotionMode | null | undefined,
  prefersReducedMotion: boolean,
): MotionTokens {
  return MOTION_MODES[resolveMotionMode(choice, prefersReducedMotion)];
}

/** True for a value Settings can store as a motion mode. */
export function isMotionMode(value: unknown): value is MotionMode {
  return typeof value === 'string' && (MOTION_MODE_NAMES as readonly string[]).includes(value);
}
