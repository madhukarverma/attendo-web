// Proves tailwind/theme.css compiles with Tailwind 4, maps every utility to a token in
// packages/ui/tokens.css, and leaves no off-scale utility (spec 9.2 to 9.5).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { before, describe, test } from 'node:test';
import { compile } from 'tailwindcss';

const require = createRequire(import.meta.url);
const tailwindDir = path.dirname(require.resolve('tailwindcss/package.json'));

/** @type {(candidates: string[]) => string} */
let build;

before(async () => {
  const theme = await readFile(new URL('../tailwind/theme.css', import.meta.url), 'utf8');
  const compiler = await compile(`@import 'tailwindcss';\n${theme}`, {
    base: tailwindDir,
    async loadStylesheet(id) {
      assert.equal(id, 'tailwindcss', `unexpected @import ${id}`);
      const file = path.join(tailwindDir, 'index.css');
      return { path: file, base: tailwindDir, content: await readFile(file, 'utf8') };
    },
  });
  build = (candidates) => compiler.build(candidates);
});

/**
 * The declarations Tailwind generates for one utility class, or null when it generates none.
 * @param {string} candidate
 */
function utility(candidate) {
  const css = build([candidate]);
  const selector = `.${candidate.replace(/[^\w-]/g, (char) => `\\${char}`)}`;
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return null;
  return css.slice(start, css.indexOf('}', start) + 1);
}

/** @param {string} candidate @param {string} declaration */
function assertMaps(candidate, declaration) {
  const rule = utility(candidate);
  assert.ok(rule, `${candidate} should exist`);
  assert.ok(rule.includes(declaration), `${candidate} should set ${declaration}, got ${rule}`);
}

/** @param {string[]} candidates */
function assertMissing(candidates) {
  for (const candidate of candidates) {
    assert.equal(utility(candidate), null, `${candidate} should not exist`);
  }
}

const colorTokens = [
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
  ...Array.from({ length: 8 }, (_, index) => `subject-${String(index)}`),
];

describe('9.2 colours', () => {
  test('9.2 every colour token has a utility that reads the token', () => {
    for (const token of colorTokens) {
      assertMaps(`bg-${token}`, `background-color: var(--${token});`);
    }
  });

  test('9.2 status tints work with an opacity modifier (the 12% tint behind a label)', () => {
    assertMaps('bg-ok/12', 'color-mix(in oklab, var(--ok) 12%, transparent)');
  });

  test("9.2 Tailwind's default palette is gone", () => {
    assertMissing(['bg-white', 'text-black', 'bg-red-500', 'border-gray-200']);
  });
});

describe('9.3 type', () => {
  test('9.3 each text style sets size, line height, tracking and weight from the tokens', () => {
    const styles = ['display', 'h1', 'h2', 'h3', 'body', 'body-strong', 'small', 'caption'];
    for (const style of [...styles, 'number-xl']) {
      assertMaps(`text-${style}`, `font-size: var(--type-${style}-size);`);
      assertMaps(`text-${style}`, `var(--type-${style}-leading)`);
      assertMaps(`text-${style}`, `var(--type-${style}-tracking)`);
      assertMaps(`text-${style}`, `var(--type-${style}-weight)`);
    }
  });

  test('9.3 the faces map to the tokens and only the five spec weights exist', () => {
    assertMaps('font-display', 'font-family: var(--face-display);');
    assertMaps('font-sans', 'font-family: var(--face-body);');
    assertMaps('font-mono', 'font-family: var(--face-code);');
    assertMaps('font-extrabold', 'font-weight: 800;');
    assertMissing([
      'text-lg',
      'text-base',
      'font-serif',
      'font-black',
      'font-thin',
      'tracking-tight',
    ]);
  });

  test('9.3 the page default face is the body stack', () => {
    assert.ok(build([]).includes('--default-font-family: var(--face-body);'));
  });
});

describe('9.4 spacing', () => {
  test('9.4 only the eight spec steps exist (step N is N x 4 px)', () => {
    for (const step of [1, 2, 3, 4, 6, 8, 12, 16]) {
      assertMaps(`p-${String(step)}`, `padding: var(--space-${String(step)});`);
    }
    assertMissing(['p-5', 'p-7', 'p-10', 'gap-20', 'm-0.5', 'mt-24']);
  });

  test('9.4 zero is none, for boxes that may be narrower than their words and for edges', () => {
    assertMaps('p-0', 'padding: 0px;');
    assertMaps('min-w-0', 'min-width: 0px;');
    assertMaps('inset-0', 'inset: 0px;');
  });
});

describe('9.5 shape and depth', () => {
  test('9.5 radius utilities are the scale plus the DS-U-001 floor', () => {
    for (const px of [4, 6, 10, 16, 24, 32]) {
      assertMaps(`rounded-${String(px)}`, `border-radius: var(--corner-${String(px)});`);
    }
    assertMaps('rounded-full', 'border-radius: calc(infinity * 1px);');
    assertMissing(['rounded-sm', 'rounded-lg', 'rounded-8', 'rounded-xl']);
  });

  test('9.5 depth utilities are the solid shadows and the overlay; no blur or glass', () => {
    for (const name of ['button', 'button-pressed', 'card', 'overlay']) {
      assertMaps(`shadow-${name}`, `--tw-shadow: var(--depth-${name});`);
    }
    assertMissing([
      'shadow-md',
      'drop-shadow-md',
      'inset-shadow-sm',
      'blur-sm',
      'backdrop-blur-md',
    ]);
  });
});

test('9.2 dark: follows data-theme, and the device only when no theme is chosen', () => {
  const css = build(['dark:bg-ink']);
  assert.ok(css.includes(":where([data-theme='dark'], [data-theme='dark'] *)"));
  assert.match(
    css,
    /@media \(prefers-color-scheme: dark\) \{\s+\.dark\\:bg-ink:where\(:root:not\(\[data-theme\]\), :root:not\(\[data-theme\]\) \*\)/,
  );
});
