import { describe, expect, test } from 'vitest';
import {
  contrastRatio,
  inSrgbGamut,
  oklchContrast,
  oklchToLinearSrgb,
  oklchToSrgb,
  parseOklch,
  relativeLuminance,
  toHex,
  type Rgb,
} from './oklch';

// Reference values were computed independently with the Python library coloraide 8.17.1
// (CSS Color 4 conversions through CIE XYZ, not the direct OKLab to sRGB matrices used here):
//   from coloraide import Color
//   s = Color('oklch(0.64 0.15 65)').convert('srgb')
//   s.in_gamut(); s.clone().clip().coords()          # gamma-encoded sRGB, clipped
//   a.convert('srgb').clip().contrast(b.convert('srgb').clip(), method='wcag21')  # sRGB screen
//   a.contrast(b, method='wcag21')                   # unclipped (wide-gamut screen)
// The rows are every distinct colour in tokens.css (both themes), then black and the sRGB
// primaries, whose OKLCH values coloraide gave for #ff0000, #00ff00 and #0000ff (they round to
// the well-known oklch(62.8% 0.2577 29.23) for red).
const REFERENCE: readonly (readonly [css: string, srgb: Rgb, inGamut: boolean])[] = [
  ['oklch(0.17 0.02 262)', [0.041581, 0.060577, 0.094924], true],
  ['oklch(0.21 0.022 262)', [0.073528, 0.095633, 0.13544], true],
  ['oklch(0.22 0.03 262)', [0.07402, 0.104262, 0.159293], true],
  ['oklch(0.25 0.024 262)', [0.107133, 0.132381, 0.177732], true],
  ['oklch(0.34 0.02 262)', [0.197252, 0.220208, 0.261058], true],
  ['oklch(0.4 0.025 262)', [0.252381, 0.282235, 0.335402], true],
  ['oklch(0.5 0.02 262)', [0.364872, 0.390286, 0.435354], true],
  ['oklch(0.54 0.2 27)', [0.78769, 0.137222, 0.14097], true],
  ['oklch(0.58 0.19 255)', [0.009655, 0.469145, 0.904443], true],
  ['oklch(0.6 0.16 150)', [0.073896, 0.601553, 0.283347], true],
  ['oklch(0.64 0.15 65)', [0.78674, 0.459228, 0], false],
  ['oklch(0.7 0.015 262)', [0.601276, 0.62212, 0.658993], true],
  ['oklch(0.7 0.17 27)', [0.964396, 0.428875, 0.385202], true],
  ['oklch(0.72 0.15 255)', [0.372547, 0.653288, 1], false],
  ['oklch(0.74 0.15 150)', [0.352652, 0.771444, 0.464203], true],
  ['oklch(0.76 0.16 82)', [0.890341, 0.646466, 0], false],
  ['oklch(0.8 0.015 262)', [0.723346, 0.744914, 0.783059], true],
  ['oklch(0.8 0.16 88)', [0.911515, 0.714284, 0.084967], true],
  ['oklch(0.82 0.14 80)', [0.95424, 0.725693, 0.298604], true],
  ['oklch(0.86 0.17 92)', [0.976363, 0.800247, 0.13002], true],
  ['oklch(0.88 0.012 255)', [0.824608, 0.847015, 0.876289], true],
  ['oklch(0.96 0.008 255)', [0.934207, 0.949473, 0.969439], true],
  ['oklch(0.96 0.01 262)', [0.933694, 0.94878, 0.975443], true],
  ['oklch(0.985 0.004 255)', [0.973573, 0.981256, 0.991312], true],
  ['oklch(1 0 0)', [1, 1, 1], true],
  ['oklch(0 0 0)', [0, 0, 0], true],
  ['oklch(0.6279553639 0.2576833038 29.2338802796)', [1, 0, 0], true],
  ['oklch(0.8664396175 0.2948272245 142.4953450414)', [0, 1, 0], true],
  ['oklch(0.4520137182 0.3132143886 264.0520226164)', [0, 0, 1], true],
];

describe('A11Y-N-002 OKLCH to sRGB converter', () => {
  test.each(REFERENCE)('A11Y-N-002 %s matches the reference sRGB', (css, expected, inGamut) => {
    const color = parseOklch(css);
    const [r, g, b] = oklchToSrgb(color);
    // 1e-4 is 0.03 of one 8-bit step: the two implementations agree far closer than that.
    expect(r).toBeCloseTo(expected[0], 4);
    expect(g).toBeCloseTo(expected[1], 4);
    expect(b).toBeCloseTo(expected[2], 4);
    expect(inSrgbGamut(oklchToLinearSrgb(color), 1e-4)).toBe(inGamut);
  });

  test('A11Y-N-002 contrast ratios match the reference (worse of clipped and unclipped)', () => {
    const cases: readonly (readonly [string, string, number])[] = [
      ['oklch(0.22 0.03 262)', 'oklch(0.985 0.004 255)', 16.6],
      // Out of sRGB: clipped 3.3404, unclipped 3.3468.
      ['oklch(0.64 0.15 65)', 'oklch(0.985 0.004 255)', 3.3404],
      // Out of sRGB: clipped 7.9533, unclipped 7.9454.
      ['oklch(0.22 0.03 262)', 'oklch(0.76 0.16 82)', 7.9454],
      ['oklch(0.72 0.15 255)', 'oklch(0.17 0.02 262)', 7.6759],
      ['oklch(1 0 0)', 'oklch(0.54 0.2 27)', 5.6063],
      ['oklch(1 0 0)', 'oklch(0 0 0)', 21],
    ];
    // Two decimals: coloraide takes luminance from CIE Y with the full-precision sRGB matrix,
    // WCAG (and this code) uses the rounded 0.2126, 0.7152, 0.0722, which moves ratios by < 0.002.
    for (const [a, b, ratio] of cases) {
      expect(oklchContrast(parseOklch(a), parseOklch(b))).toBeCloseTo(ratio, 2);
      expect(oklchContrast(parseOklch(b), parseOklch(a))).toBeCloseTo(ratio, 2);
    }
  });

  test('A11Y-N-002 WCAG luminance and ratio limits', () => {
    expect(relativeLuminance([1, 1, 1])).toBeCloseTo(1, 10);
    expect(relativeLuminance([0, 0, 0])).toBe(0);
    // Below the 0.04045 knee the transfer function is linear.
    expect(relativeLuminance([0.04, 0.04, 0.04])).toBeCloseTo(0.04 / 12.92, 10);
    expect(contrastRatio(1, 0)).toBeCloseTo(21, 10);
    expect(contrastRatio(0.5, 0.5)).toBe(1);
  });
});

describe('parseOklch', () => {
  test('reads lightness, chroma, hue and alpha', () => {
    expect(parseOklch('oklch(0.22 0.03 262 / 0.18)')).toEqual({
      l: 0.22,
      c: 0.03,
      h: 262,
      alpha: 0.18,
    });
    expect(parseOklch(' OKLCH( .5  0 -10 ) ')).toEqual({ l: 0.5, c: 0, h: -10, alpha: 1 });
  });

  test.each([
    '#ffffff',
    'oklch(50% 0.1 20)',
    'oklch(0.5 0.1)',
    'oklch(0.5 0.1 none)',
    'oklab(0.5 0 0)',
  ])('rejects %s', (text) => {
    expect(() => parseOklch(text)).toThrow(SyntaxError);
  });
});

describe('toHex', () => {
  test('rounds and clamps each channel', () => {
    expect(toHex([1, 0, 0])).toBe('#ff0000');
    expect(toHex(oklchToSrgb(parseOklch('oklch(0.22 0.03 262)')))).toBe('#131b29');
    expect(toHex([1.2, -0.1, 0.5])).toBe('#ff0080');
  });
});
