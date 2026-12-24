import { describe, expect, test } from 'vitest';
import { pentoseMood, phosphateMood } from './mood';

describe('9.7 Pentose follows overall attendance', () => {
  test('9.7 it is happy when every subject is on track', () => {
    expect(pentoseMood(['onTrack', 'onTrack'])).toBe('happy');
  });

  test('9.7 one subject close to its target makes it neutral', () => {
    expect(pentoseMood(['onTrack', 'close'])).toBe('neutral');
  });

  test('9.7 one subject below its target makes it sad, whatever the others are', () => {
    expect(pentoseMood(['close', 'below', 'onTrack'])).toBe('sad');
  });

  test('9.7 it is neutral without subjects', () => {
    expect(pentoseMood([])).toBe('neutral');
  });
});

describe('9.7 Phosphate follows the subjects marked on the day shown', () => {
  test('9.7 it is neutral before the first mark', () => {
    expect(phosphateMood([])).toBe('neutral');
  });

  test('9.7 it is happy while the marked subjects are on track, close ones included', () => {
    expect(phosphateMood(['onTrack', 'close'])).toBe('happy');
  });

  test('9.7 it is sad when a marked subject is below its target', () => {
    expect(phosphateMood(['onTrack', 'below'])).toBe('sad');
  });
});
