import { describe, expect, test } from 'vitest';
import { pentoseMood, phosphateMood } from './mood';

describe('9.7 Pentose mood (Home, overall attendance)', () => {
  test('9.7 all subjects on track is happy', () => {
    expect(pentoseMood(['onTrack', 'onTrack'])).toBe('happy');
  });

  test('9.7 any subject within 5 points above its target is neutral', () => {
    expect(pentoseMood(['onTrack', 'close'])).toBe('neutral');
  });

  test('9.7 any subject below its target is sad', () => {
    expect(pentoseMood(['close', 'below', 'onTrack'])).toBe('sad');
  });

  test('9.7 no active subjects is neutral', () => {
    expect(pentoseMood([])).toBe('neutral');
  });
});

describe('9.7 Phosphate mood (Classes, selected day)', () => {
  test('9.7 no marks yet on the day is neutral', () => {
    expect(phosphateMood([])).toBe('neutral');
  });

  test('9.7 every subject marked that day on track is happy', () => {
    expect(phosphateMood(['onTrack', 'close'])).toBe('happy');
  });

  test('9.7 any subject marked that day below its target is sad', () => {
    expect(phosphateMood(['onTrack', 'below'])).toBe('sad');
  });
});
