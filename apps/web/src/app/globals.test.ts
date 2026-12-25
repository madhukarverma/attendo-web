import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { compile } from 'tailwindcss';
import { MOTION_MODES, timedCurve } from '@attendo/ui';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Tailwind says nothing about a class that isn't on the theme's scales (9.2 to 9.5): `p-5` gives no
// CSS, and the screen is only a little off. So every class that the app's code names has to be in
// the CSS that the app ships.

const require = createRequire(import.meta.url);
const SRC = path.resolve(import.meta.dirname, '..');

const globals = path.join(SRC, 'app/globals.css');
const compiler = await compile(readFileSync(globals, 'utf8'), {
  base: path.dirname(globals),
  loadStylesheet(id) {
    const file = require.resolve(id === 'tailwindcss' ? 'tailwindcss/index.css' : id);
    return Promise.resolve({
      path: file,
      base: path.dirname(file),
      content: readFileSync(file, 'utf8'),
    });
  },
});

const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
  (file) => /\.tsx?$/u.test(file) && !/\.test\.tsx?$/u.test(file) && !file.startsWith('test/'),
);

interface ClassList {
  file: string;
  /** Whether a className has it; else it may be any text. */
  certain: boolean;
  names: string[];
}

/** The text of a string, or of a template's piece without the words that a `${}` completes. */
function textOf(node: ts.Node): string | null {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateHead(node)) return node.text.replace(/\S+$/u, '');
  if (ts.isTemplateMiddle(node)) return node.text.replace(/^\S+|\S+$/gu, '');
  if (ts.isTemplateTail(node)) return node.text.replace(/^\S+/u, '');
  return null;
}

/** Every text of a file that may be a list of classes. */
function classLists(file: string): ClassList[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(path.join(SRC, file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: ClassList[] = [];
  const visit = (node: ts.Node, certain: boolean) => {
    // What a condition compares isn't a class, nor is a property's name.
    if (ts.isBinaryExpression(node) && /^[!=]==$/u.test(node.operatorToken.getText())) return;
    if (ts.isElementAccessExpression(node)) return;
    const names = textOf(node)?.split(/\s+/u).filter(Boolean) ?? [];
    if (names.length > 0) found.push({ file, certain, names });
    const isClass = ts.isJsxAttribute(node) && node.name.getText() === 'className';
    ts.forEachChild(node, (child) => {
      visit(child, certain || isClass);
    });
  };
  visit(source, false);
  return found;
}

const lists = files.flatMap(classLists);
const css = compiler.build(lists.flatMap(({ names }) => names));
/** The classes it styles: CSS writes one as `lg\:p-4`, and as `\32 xl\:p-4` if a digit comes first. */
const styled = new Set(
  Array.from(css.matchAll(/\.((?:\\[\da-f]{1,6} |\\.|[\w-])+)/gu), ([, name = '']) =>
    name
      .replace(/\\([\da-f]{1,6}) /gu, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
      .replace(/\\(.)/gu, '$1'),
  ),
);

/** What nothing but a class looks like. */
const CLASS_LIKE =
  /^(?:\S+:)?-?(?:bg|text|border|rounded|shadow|gap|size|basis|inset|top|bottom|(?:m[ai][nx]-)?[wh]|[mp][xytrbl]?)-/u;

describe('9.4 the classes in the code', () => {
  it('9.4 each one is in the CSS that the app ships', () => {
    // A text outside a className counts once one of its words is a class, or looks like one.
    const isList = ({ certain, names }: ClassList) =>
      certain ||
      names.some((name) => CLASS_LIKE.test(name) || (/[-:]/u.test(name) && styled.has(name)));
    const without = lists
      .filter(isList)
      .flatMap(({ file, names }) =>
        names.filter((name) => !styled.has(name)).map((name) => `${file}: ${name}`),
      );
    expect(without).toEqual([]);
    expect(lists.filter(isList).length).toBeGreaterThan(300);
  });
});

describe('9.8 the motion that the browser draws itself', () => {
  it('MOT-U-010 a name grows as the registry’s `enter` says', () => {
    const { durationMs, easing } = timedCurve(MOTION_MODES.apple.enter);
    const [, rule] = /::view-transition-group\(\*\)[^{]*\{([^}]*)\}/u.exec(css) ?? [];
    expect(rule).toContain(`animation-duration: ${String(durationMs)}ms;`);
    expect(rule).toContain(`animation-timing-function: ${easing};`);
  });
});
