// The non-colour scales in tokens.css match spec 9.3, 9.4 and 9.5 exactly, and the TypeScript
// radius scale (DS-U-001) matches the CSS.
import { describe, expect, test } from 'vitest';
import { findRule, readTokensCss } from '../test/tokens-css';
import { CONCENTRIC_FLOOR, RADIUS_SCALE } from './shape/concentric';

const rules = readTokensCss();
const scales = findRule(rules, '', ':root').declarations;
const depth = findRule(rules, '', ':root, [data-theme]').declarations;

function withPrefix(prefix: string): Record<string, string> {
  return Object.fromEntries([...scales].filter(([name]) => name.startsWith(prefix)));
}

describe('9.3 type scale', () => {
  // Style: size, line height, tracking, weight, face (spec 9.3 table).
  const table = {
    display: ['clamp(2.5rem, 6vw, 4rem)', '1.02', '-0.03em', '800', 'display'],
    h1: ['2rem', '1.1', '-0.02em', '800', 'display'],
    h2: ['1.5rem', '1.15', '-0.015em', '700', 'display'],
    h3: ['1.125rem', '1.3', '-0.005em', '600', 'body'],
    body: ['1rem', '1.5', '0', '400', 'body'],
    'body-strong': ['1rem', '1.5', '0', '600', 'body'],
    small: ['0.875rem', '1.45', '0.005em', '400', 'body'],
    caption: ['0.75rem', '1.4', '0.01em', '500', 'body'],
    'number-xl': ['3.5rem', '1', '-0.03em', '800', 'display'],
  } as const;

  test('9.3 every style has exactly the spec size, line height, tracking, weight and face', () => {
    const expected: Record<string, string> = {};
    for (const [style, [size, leading, tracking, weight, face]] of Object.entries(table)) {
      expected[`--type-${style}-size`] = size;
      expected[`--type-${style}-leading`] = leading;
      expected[`--type-${style}-tracking`] = tracking;
      expected[`--type-${style}-weight`] = weight;
      expected[`--type-${style}-face`] = `var(--face-${face})`;
    }
    expect(withPrefix('--type-')).toEqual(expected);
  });

  test('9.3 the body and code faces are the spec system stacks', () => {
    expect(scales.get('--face-body')).toBe(
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif",
    );
    expect(scales.get('--face-code')).toBe(
      "ui-monospace, 'SF Mono', 'Cascadia Mono', 'Roboto Mono', monospace",
    );
  });
});

describe('9.4 spacing', () => {
  test('9.4 the spacing tokens are exactly 4, 8, 12, 16, 24, 32, 48 and 64 px', () => {
    const values = Object.entries(withPrefix('--space-')).map(([name, value]) => {
      expect(value).toBe(`${String(Number(name.slice('--space-'.length)) * 4)}px`);
      return value;
    });
    expect(values).toEqual(['4px', '8px', '12px', '16px', '24px', '32px', '48px', '64px']);
  });
});

describe('9.5 radius and depth', () => {
  test('DS-U-001 the radius tokens are the scale, the concentric floor and full', () => {
    const expected = Object.fromEntries(
      [CONCENTRIC_FLOOR, ...RADIUS_SCALE].map((px) => [
        `--corner-${String(px)}`,
        `${String(px)}px`,
      ]),
    );
    expect(withPrefix('--corner-')).toEqual({ ...expected, '--corner-full': '9999px' });
  });

  test('9.5 the depth tokens are the spec solid shadows and the overlay shadow', () => {
    expect(Object.fromEntries(depth)).toEqual({
      '--depth-button': '0 4px 0 0 var(--ink)',
      '--depth-button-pressed': '0 1px 0 0 var(--ink)',
      '--depth-card': '0 3px 0 0 var(--ink)',
      '--depth-overlay': '0 16px 40px oklch(0.22 0.03 262 / 0.18)',
    });
  });
});
