// Test support: reads the real packages/ui/tokens.css into rules, so tests check the file the
// app ships, not a copy. Handles what tokens.css uses: comments, rules and one @media level.
import tokensCss from '../tokens.css?raw';

export interface CssRule {
  /** The enclosing at-rule prelude, for example `@media (prefers-color-scheme: dark)`, or ''. */
  readonly atRule: string;
  /** The selector list with whitespace collapsed, for example `:root, [data-theme='light']`. */
  readonly selector: string;
  /** Custom properties and other declarations, name to value (whitespace collapsed). */
  readonly declarations: ReadonlyMap<string, string>;
}

const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim();

function parseCssRules(css: string): CssRule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRule[] = [];
  const preludes: string[] = [];
  let buffer = '';
  for (const char of text) {
    if (char === '{') {
      if (buffer.includes(';')) {
        throw new SyntaxError(`Declarations before a nested block: ${collapse(buffer)}`);
      }
      preludes.push(collapse(buffer));
      buffer = '';
    } else if (char === '}') {
      const selector = preludes.pop();
      if (selector === undefined) {
        throw new SyntaxError('Unbalanced } in tokens.css');
      }
      if (buffer.trim() !== '') {
        rules.push({
          atRule: preludes.join(' '),
          selector,
          declarations: parseDeclarations(buffer),
        });
      }
      buffer = '';
    } else {
      buffer += char;
    }
  }
  if (preludes.length > 0 || buffer.trim() !== '') {
    throw new SyntaxError('Unclosed block in tokens.css');
  }
  return rules;
}

function parseDeclarations(body: string): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const part of body.split(';')) {
    if (part.trim() === '') continue;
    const colon = part.indexOf(':');
    if (colon < 0) {
      throw new SyntaxError(`Not a declaration: ${collapse(part)}`);
    }
    const name = part.slice(0, colon).trim();
    if (declarations.has(name)) {
      throw new SyntaxError(`${name} is declared twice in one rule`);
    }
    declarations.set(name, collapse(part.slice(colon + 1)));
  }
  return declarations;
}

export function readTokensCss(): CssRule[] {
  if (tokensCss.trim() === '') {
    throw new Error('tokens.css was read as empty: check css.include in vitest.config.js');
  }
  return parseCssRules(tokensCss);
}

/** The one rule with this at-rule and selector. Throws when there is none or more than one. */
export function findRule(rules: readonly CssRule[], atRule: string, selector: string): CssRule {
  const found = rules.filter((rule) => rule.atRule === atRule && rule.selector === selector);
  const rule = found.length === 1 ? found[0] : undefined;
  if (!rule) {
    throw new Error(`Expected one "${atRule} ${selector}" rule, found ${String(found.length)}`);
  }
  return rule;
}
