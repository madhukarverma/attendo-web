// A11Y-N-002: every colour pair spec 9.2 lists meets WCAG contrast in every theme. The values
// come from the real tokens.css. If a pair fails, change only that token's L in steps of 0.01,
// note it in tokens.css and in ADR-0014. Never lower a minimum.
import { describe, expect, test } from 'vitest';
import { findRule, readTokensCss } from '../../test/tokens-css';
import { oklchContrast, oklchToSrgb, parseOklch, toHex } from './oklch';
import {
  COLOR_TOKENS,
  CONTRAST_PAIRS,
  MASCOT_TOKENS,
  SCRIM_TOKEN,
  SUBJECT_TOKENS,
  THEMES,
  type Theme,
} from './tokens';

const rules = readTokensCss();

/** Where each theme's colours live in tokens.css. */
const THEME_RULES = {
  light: findRule(rules, '', ":root, [data-theme='light']"),
  dark: findRule(rules, '', "[data-theme='dark']"),
} satisfies Record<Theme, unknown>;

/** Dark again, for "Match device" on a dark device. Must equal THEME_RULES.dark. */
const DEVICE_DARK = findRule(
  rules,
  '@media (prefers-color-scheme: dark)',
  ':root:not([data-theme])',
);

const THEME_TOKENS = [...COLOR_TOKENS, ...SUBJECT_TOKENS, ...MASCOT_TOKENS, SCRIM_TOKEN].map(
  (name) => `--${name}`,
);

function tokenValue(theme: Theme, token: string): string {
  const value = THEME_RULES[theme].declarations.get(`--${token}`);
  if (value === undefined) {
    throw new Error(`--${token} is missing from the ${theme} theme`);
  }
  return value;
}

describe('A11Y-N-002 tokens.css defines every theme completely', () => {
  test.each(THEMES)(
    'A11Y-N-002 the %s theme defines every colour token and its colour-scheme',
    (theme) => {
      const declarations = THEME_RULES[theme].declarations;
      expect([...declarations.keys()].sort()).toEqual([...THEME_TOKENS, 'color-scheme'].sort());
      expect(declarations.get('color-scheme')).toBe(theme);
    },
  );

  test('A11Y-N-002 the "Match device" dark block is identical to the dark theme', () => {
    expect(Object.fromEntries(DEVICE_DARK.declarations)).toEqual(
      Object.fromEntries(THEME_RULES.dark.declarations),
    );
  });

  test('A11Y-N-002 no other rule overrides a colour token', () => {
    const themeRules = new Set([THEME_RULES.light, THEME_RULES.dark, DEVICE_DARK]);
    for (const rule of rules.filter((candidate) => !themeRules.has(candidate))) {
      for (const name of rule.declarations.keys()) {
        expect(THEME_TOKENS, `${rule.selector} sets ${name}`).not.toContain(name);
      }
    }
  });

  test('A11Y-N-002 the spec lists 23 pairs per theme', () => {
    expect(CONTRAST_PAIRS).toHaveLength(23);
  });
});

describe('A11Y-N-002 contrast of every listed pair in every theme', () => {
  const rows = THEMES.flatMap((theme) => CONTRAST_PAIRS.map((pair) => ({ theme, ...pair })));

  test.each(rows)(
    'A11Y-N-002 $theme: --$foreground on --$background is at least $minimum:1 ($use)',
    ({ theme, foreground, background, minimum }) => {
      const fg = parseOklch(tokenValue(theme, foreground));
      const bg = parseOklch(tokenValue(theme, background));
      const ratio = oklchContrast(fg, bg);
      const detail = `${toHex(oklchToSrgb(fg))} on ${toHex(oklchToSrgb(bg))} is ${ratio.toFixed(2)}:1`;
      expect(ratio, detail).toBeGreaterThanOrEqual(minimum);
    },
  );
});
