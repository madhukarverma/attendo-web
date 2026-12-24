import { describe, expect, it } from 'vitest';

import {
  MOTION_MODE_NAMES,
  MOTION_MODES,
  isMotionMode,
  motionTokens,
  resolveMotionMode,
  type MotionTokens,
} from './modes';

function springs(tokens: MotionTokens) {
  return [tokens.spring.snappy, tokens.spring.settle, tokens.spring.release];
}

describe('9.8 motion registry', () => {
  it('9.8 every mode Settings offers has tokens', () => {
    expect(Object.keys(MOTION_MODES).sort()).toEqual([...MOTION_MODE_NAMES].sort());
  });

  it('9.8 Apple mode uses the spec table values', () => {
    const apple = MOTION_MODES.apple;
    expect(apple.enabled).toBe(true);
    expect(apple.idle).toBe(true);
    expect(apple.spring.snappy).toEqual({ type: 'spring', visualDuration: 0.25, bounce: 0 });
    expect(apple.spring.settle).toEqual({ type: 'spring', visualDuration: 0.3, bounce: 0 });
    expect(apple.spring.release).toEqual({ type: 'spring', visualDuration: 0.3, bounce: 0.15 });
    expect(apple.enter).toEqual({ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] });
    expect(apple.exit).toEqual({ duration: 0.15, ease: [0.4, 0, 1, 1] });
    // MOT-U-002: switching tabs is the shortest fade, on the enter curve.
    expect(apple.tab).toEqual({ duration: 0.12, ease: [0.2, 0.8, 0.2, 1] });
    // MOT-U-002: marking changes only the colour, in 100 ms.
    expect(apple.mark).toEqual({ duration: 0.1, ease: [0.2, 0.8, 0.2, 1] });
    // 9.7: the onboarding finish takes 600 ms.
    expect(apple.finish).toEqual({ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] });
  });

  it('MOT-U-001 Apple tokens settle within 300 ms, except the onboarding finish', () => {
    const apple = MOTION_MODES.apple;
    for (const spring of springs(apple)) expect(spring.visualDuration).toBeLessThanOrEqual(0.3);
    for (const timed of [apple.enter, apple.exit, apple.tab, apple.mark]) {
      expect(timed.duration).toBeLessThanOrEqual(0.3);
    }
  });

  it('9.8 None mode disables everything: instant transitions, no idle loops', () => {
    const none = MOTION_MODES.none;
    expect(none.enabled).toBe(false);
    expect(none.idle).toBe(false);
    for (const spring of springs(none)) {
      expect(spring.visualDuration).toBe(0);
      expect(spring.bounce).toBe(0);
    }
    for (const timed of [none.enter, none.exit, none.tab, none.mark, none.finish]) {
      expect(timed.duration).toBe(0);
    }
  });
});

describe('SET-F-030 default motion mode', () => {
  it('SET-F-030 defaults to Apple when the device has no preference', () => {
    expect(resolveMotionMode(undefined, false)).toBe('apple');
    expect(resolveMotionMode(null, false)).toBe('apple');
  });

  it('SET-F-030 reduced motion selects None when the user made no choice', () => {
    expect(resolveMotionMode(undefined, true)).toBe('none');
    expect(resolveMotionMode(null, true)).toBe('none');
  });

  it('SET-F-030 an explicit Apple choice wins over reduced motion', () => {
    expect(resolveMotionMode('apple', true)).toBe('apple');
  });

  it('SET-F-030 an explicit None choice wins without reduced motion', () => {
    expect(resolveMotionMode('none', false)).toBe('none');
  });

  it('SET-F-030 motionTokens returns the resolved mode from the registry', () => {
    expect(motionTokens(undefined, true)).toBe(MOTION_MODES.none);
    expect(motionTokens('apple', true)).toBe(MOTION_MODES.apple);
  });

  it('SET-F-030 only known names are motion modes', () => {
    expect(isMotionMode('apple')).toBe(true);
    expect(isMotionMode('none')).toBe(true);
    expect(isMotionMode('subtle')).toBe(false);
    expect(isMotionMode(1)).toBe(false);
    expect(isMotionMode(null)).toBe(false);
  });
});
