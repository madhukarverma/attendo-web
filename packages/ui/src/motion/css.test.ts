import { describe, expect, it } from 'vitest';
import { motionStyle, motionVariables, springCurve, timedCurve } from './css';
import { MOTION_MODES } from './modes';

const points = (easing: string) =>
  easing
    .replace(/^linear\(|\)$/g, '')
    .split(',')
    .map(Number);

describe('MOT-U-009 the registry as interruptible CSS transitions', () => {
  it('MOT-U-001 snappy and settle look done by their visualDuration, as Motion plays them', () => {
    const snappy = springCurve(MOTION_MODES.apple.spring.snappy);
    const settle = springCurve(MOTION_MODES.apple.spring.settle);
    // A critically damped spring with visualDuration v is within 0.5% of its target after
    // 7.43 / (2 pi / 1.2 v) seconds: 355 ms for snappy, 426 ms for settle.
    expect(snappy.durationMs).toBe(355);
    expect(settle.durationMs).toBe(426);
    // By its visualDuration (250 and 300 ms, MOT-U-001) the move is visually done.
    const at = (curve: typeof snappy, ms: number) =>
      points(curve.easing)[Math.round((ms / curve.durationMs) * 30)] ?? 0;
    expect(at(snappy, 250)).toBeGreaterThan(0.95);
    expect(at(settle, 300)).toBeGreaterThan(0.95);
  });

  it('MOT-U-009 a bounce-free spring rises from 0 to exactly 1 and never overshoots', () => {
    const values = points(springCurve(MOTION_MODES.apple.spring.snappy).easing);
    expect(values).toHaveLength(31);
    expect(values[0]).toBe(0);
    expect(values.at(-1)).toBe(1);
    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]).toBeGreaterThanOrEqual(values[index - 1] ?? 0);
      expect(values[index]).toBeLessThanOrEqual(1);
    }
  });

  it('MOT-U-009 the release spring overshoots, as its bounce of 0.15 asks', () => {
    const values = points(springCurve(MOTION_MODES.apple.spring.release).easing);
    expect(Math.max(...values)).toBeGreaterThan(1);
    expect(values.at(-1)).toBe(1);
  });

  it('MOT-U-001 enter and exit keep their 200 ms and 150 ms timings', () => {
    expect(timedCurve(MOTION_MODES.apple.enter)).toEqual({
      durationMs: 200,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    });
    expect(timedCurve(MOTION_MODES.apple.exit)).toEqual({
      durationMs: 150,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
    });
  });

  it('SET-F-030 None mode makes every transition instant and stops idle loops', () => {
    const none = motionVariables(MOTION_MODES.none);
    for (const name of ['snappy', 'settle', 'enter', 'exit', 'tab', 'mark', 'finish']) {
      expect(none[`--motion-${name}-duration`]).toBe('0ms');
    }
    expect(none['--motion-idle']).toBe('paused');
    expect(springCurve({ type: 'spring', visualDuration: 0, bounce: 0 })).toEqual({
      durationMs: 0,
      easing: 'linear',
    });
    // Even with real curves, a disabled mode is instant.
    expect(
      motionVariables({ ...MOTION_MODES.apple, enabled: false })['--motion-snappy-duration'],
    ).toBe('0ms');
  });

  it('SET-F-030 Apple mode sets every variable components read', () => {
    const apple = motionStyle('apple');
    expect(Object.keys(apple).sort()).toEqual([
      '--motion-enter-duration',
      '--motion-enter-easing',
      '--motion-exit-duration',
      '--motion-exit-easing',
      '--motion-finish-duration',
      '--motion-finish-easing',
      '--motion-idle',
      '--motion-mark-duration',
      '--motion-mark-easing',
      '--motion-settle-duration',
      '--motion-settle-easing',
      '--motion-snappy-duration',
      '--motion-snappy-easing',
      '--motion-tab-duration',
      '--motion-tab-easing',
    ]);
    expect(apple['--motion-idle']).toBe('running');
    expect(apple['--motion-snappy-duration']).toBe('355ms');
    expect(apple['--motion-snappy-easing']).toMatch(/^linear\(0, /);
  });

  it('MOT-U-002 switching tabs is a 120 ms fade, marking a 100 ms colour change', () => {
    const apple = motionStyle('apple');
    expect(apple['--motion-tab-duration']).toBe('120ms');
    expect(apple['--motion-mark-duration']).toBe('100ms');
    for (const name of ['tab', 'mark'] as const) {
      expect(apple[`--motion-${name}-easing`]).toBe('cubic-bezier(0.2, 0.8, 0.2, 1)');
    }
  });

  it('9.7 the onboarding finish takes 600 ms', () => {
    expect(motionStyle('apple')['--motion-finish-duration']).toBe('600ms');
  });
});
