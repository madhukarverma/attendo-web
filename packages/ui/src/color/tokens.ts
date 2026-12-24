// The colour tokens of spec 9.2 and the contrast pairs of A11Y-N-002. tokens.css holds the
// values; these lists say which names every theme must define and which pairs must pass.

/** Every theme colour token in tokens.css, without the leading `--`. */
export const COLOR_TOKENS = [
  'paper',
  'surface',
  'surface-2',
  'line',
  'ink',
  'ink-2',
  'ink-3',
  'brand',
  'brand-strong',
  'focus',
  'ok',
  'warn',
  'bad',
  'on-brand',
  'on-bad',
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

/** Subject colour tokens (`--subject-0` to `--subject-7`): marks only, so not contrast-tested. */
export const SUBJECT_TOKENS = [0, 1, 2, 3, 4, 5, 6, 7].map((index) => `subject-${String(index)}`);

/** Mascot body colours (9.7): drawings only, so not contrast-tested. */
export const MASCOT_TOKENS = ['mascot-pentose', 'mascot-phosphate', 'mascot-base'] as const;

/** What dims the page behind a sheet (9.6): no text sits on it, so not contrast-tested. */
export const SCRIM_TOKEN = 'scrim';

/** The themes tokens.css defines. Stage 9 adds more (SET-F-010). */
export const THEMES = ['light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

export interface ContrastPair {
  readonly foreground: ColorToken;
  readonly background: ColorToken;
  /** 4.5 for text, 3 for large text and UI parts (WCAG 1.4.3 and 1.4.11). */
  readonly minimum: 4.5 | 3;
  /** Why the pair matters, from 9.2. */
  readonly use: string;
}

function pairs(
  foregrounds: readonly ColorToken[],
  backgrounds: readonly ColorToken[],
  minimum: ContrastPair['minimum'],
  use: string,
): ContrastPair[] {
  return foregrounds.flatMap((foreground) =>
    backgrounds.map((background) => ({ foreground, background, minimum, use })),
  );
}

/** Every pair spec 9.2 lists for A11Y-N-002. Never lower a minimum. */
export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  ...pairs(['ink', 'ink-2', 'ink-3'], ['paper', 'surface', 'surface-2'], 4.5, 'text'),
  ...pairs(['on-brand'], ['brand', 'brand-strong'], 4.5, 'text on brand'),
  ...pairs(['paper'], ['ink'], 4.5, 'selected segment, toast'),
  ...pairs(['on-bad'], ['bad'], 4.5, 'danger button'),
  ...pairs(
    ['ok', 'warn', 'bad', 'focus', 'ink-3'],
    ['paper', 'surface'],
    3,
    'status, focus ring, input border',
  ),
];
