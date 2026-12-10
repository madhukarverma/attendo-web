import { displayPercent, meetsTarget } from './format';

describe('5.1 percent display, used by insights', () => {
  test('5.1 examples at a 75% target: below target rounds down', () => {
    expect(displayPercent(74.6, 0, false)).toBe('74');
    expect(displayPercent(74.6, 1, false)).toBe('74.6');
    expect(displayPercent(74.96, 0, false)).toBe('74');
    expect(displayPercent(74.96, 1, false)).toBe('74.9');
  });

  test('5.1 examples at a 75% target: on track rounds half-up', () => {
    expect(displayPercent(85.25, 0, true)).toBe('85');
    expect(displayPercent(85.25, 1, true)).toBe('85.3');
    expect(displayPercent(85.5, 0, true)).toBe('86');
    expect(displayPercent(100, 1, true)).toBe('100.0');
  });

  test('5.1 floating-point noise never drops a whole value', () => {
    // 0.7 × 100 is 70.00000000000001 and 0.29 × 100 is 28.999999999999996 in binary.
    expect(displayPercent(0.7 * 100, 0, false)).toBe('70');
    expect(displayPercent(0.29 * 100, 0, false)).toBe('29');
  });

  test('5.1 isOnTrack uses EPSILON at the boundary', () => {
    expect(meetsTarget(75, 75)).toBe(true);
    expect(meetsTarget(75 - 1e-12, 75)).toBe(true);
    expect(meetsTarget(74.99, 75)).toBe(false);
  });
});
