// OKLCH to sRGB and WCAG contrast, written by hand so the contrast test (A11Y-N-002) needs no
// colour library. Matrices are Björn Ottosson's published OKLab ones
// (https://bottosson.github.io/posts/oklab/), as used by CSS Color 4.

/** An OKLCH colour: lightness 0 to 1, chroma 0 or more, hue in degrees, alpha 0 to 1. */
export interface Oklch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
  readonly alpha: number;
}

/** sRGB channels. Gamma-encoded and 0 to 1 unless the function says otherwise. */
export type Rgb = readonly [r: number, g: number, b: number];

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)`;
const OKLCH_PATTERN = new RegExp(
  String.raw`^oklch\(\s*(${NUMBER})\s+(${NUMBER})\s+(${NUMBER})(?:\s*\/\s*(${NUMBER}))?\s*\)$`,
  'i',
);

/**
 * Parses the plain-number `oklch(L C H)` or `oklch(L C H / A)` notation used in tokens.css.
 * Throws a SyntaxError for anything else (percentages, `none`, units), so a token written
 * another way fails the contrast test instead of being skipped.
 */
export function parseOklch(text: string): Oklch {
  const match = OKLCH_PATTERN.exec(text.trim());
  if (!match) {
    throw new SyntaxError(`Not a plain oklch() colour: ${text}`);
  }
  const [, l, c, h, alpha] = match;
  return {
    l: Number(l),
    c: Number(c),
    h: Number(h),
    alpha: alpha === undefined ? 1 : Number(alpha),
  };
}

/**
 * OKLCH to linear-light sRGB, without gamut mapping: channels outside 0 to 1 mean the colour
 * is outside sRGB (a wide-gamut screen can still show it).
 */
export function oklchToLinearSrgb({ l, c, h }: Oklch): Rgb {
  const hue = (h * Math.PI) / 180;
  const a = c * Math.cos(hue);
  const b = c * Math.sin(hue);

  const lCone = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mCone = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const sCone = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * lCone - 3.3077115913 * mCone + 0.2309699292 * sCone,
    -1.2684380046 * lCone + 2.6097574011 * mCone - 0.3413193965 * sCone,
    -0.0041960863 * lCone - 0.7034186147 * mCone + 1.707614701 * sCone,
  ];
}

/** The sRGB transfer function (IEC 61966-2-1), applied to a 0 to 1 linear value. */
function encode(linear: number): number {
  return linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
}

/** The inverse sRGB transfer function, the linearisation step of WCAG relative luminance. */
function decode(encoded: number): number {
  return encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Whether every linear channel is inside sRGB, allowing for rounding in the matrices. */
export function inSrgbGamut(linear: Rgb, tolerance = 1e-6): boolean {
  return linear.every((channel) => channel >= -tolerance && channel <= 1 + tolerance);
}

/**
 * OKLCH to gamma-encoded sRGB, 0 to 1. Out-of-gamut channels are clipped, as an sRGB screen
 * shows them. Alpha is ignored: tokens used for contrast are opaque.
 */
export function oklchToSrgb(color: Oklch): Rgb {
  const [r, g, b] = oklchToLinearSrgb(color);
  return [encode(clamp01(r)), encode(clamp01(g)), encode(clamp01(b))];
}

/** sRGB as a lowercase `#rrggbb` string, for messages and stories. */
export function toHex(rgb: Rgb): string {
  return `#${rgb
    .map((channel) =>
      Math.round(clamp01(channel) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** WCAG 2.2 relative luminance of a gamma-encoded sRGB colour (0 is black, 1 is white). */
export function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * decode(r) + 0.7152 * decode(g) + 0.0722 * decode(b);
}

/** Luminance straight from linear channels, without clipping (what a wide-gamut screen shows). */
export function linearLuminance([r, g, b]: Rgb): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two luminances, from 1 to 21. The order doesn't matter. */
export function contrastRatio(luminanceA: number, luminanceB: number): number {
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * The contrast of two OKLCH colours as the worse of an sRGB screen (clipped) and a wide-gamut
 * screen (unclipped). For colours inside sRGB the two are equal.
 */
export function oklchContrast(a: Oklch, b: Oklch): number {
  const srgb = contrastRatio(relativeLuminance(oklchToSrgb(a)), relativeLuminance(oklchToSrgb(b)));
  const wide = contrastRatio(
    linearLuminance(oklchToLinearSrgb(a)),
    linearLuminance(oklchToLinearSrgb(b)),
  );
  return Math.min(srgb, wide);
}
