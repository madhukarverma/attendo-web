import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// PUB-F-002, spec 10.1: /privacy and /terms show the templates in docs/legal/, read when the page
// is built (both pages are static), so the text the Owner reviews is the text students read. The
// templates use a small part of Markdown, which this file turns into blocks for the page: one "#"
// title, "##" and "###" headings, paragraphs, "- " lists (a line indented by two spaces carries on
// an item), **bold**, `code` and [links](/a-page, #a-heading, https: or mailto:). Anything else
// stops the build instead of showing wrongly: a table, a numbered or nested list, a rule, HTML or
// an entity, _underscores_ or ~~strikes~~, a link elsewhere or to a heading the page doesn't
// have, a heading whose anchor can't spell it, an em dash (0.4.7).

export type LegalDocumentName = 'privacy' | 'terms';

export type LegalInline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; text: string; href: string };

export type LegalBlock =
  | { kind: 'heading'; level: 2 | 3; id: string; text: string }
  | { kind: 'paragraph'; content: LegalInline[] }
  | { kind: 'list'; items: LegalInline[][] };

export interface LegalDocument {
  title: string;
  blocks: LegalBlock[];
}

const INLINE = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
// A page of this site ("//host" would be another site), an anchor, https: or mailto:.
const SAFE_HREF =
  /^(?:\/(?!\/)[a-z0-9/-]*(?:#[a-z0-9-]+)?|#[a-z0-9-]+|https:\/\/\S+|mailto:\S+@\S+)$/;
// What only the supported syntax may use, so a typo or other Markdown can't reach the page as raw
// text: HTML, entities, ~~strikes~~ and _emphasis_ (an underscore inside a word is fine).
const MARKUP = /[*`[\]<>~]|&#?\w+;|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/u;
// "#" here is never a heading: those are read first.
const UNSUPPORTED_LINE = /^(?:#|>|\||\d+[.)]\s|[*+]\s|```|<|(?:-{3,}|={3,}|_{3,})\s*$)/;

/** Stops the build, naming the file and line (changelog.ts reads apps/web/CHANGELOG.md too). */
export function fail(line: number, problem: string, file = 'docs/legal'): never {
  throw new Error(`${file}, line ${String(line)}: ${problem}`);
}

/** Spec 0.4.7: no line a page shows holds an em dash. changelog.ts checks its file with it too. */
export function checkNoEmDash(raw: string, line: number, file?: string): void {
  if (raw.includes('\u2014')) fail(line, 'no em dashes (spec 0.4.7)', file);
}

/** Refuses a line that starts Markdown outside the subset (a quote, table, numbered list...). */
export function checkSupportedLine(text: string, line: number, file?: string): void {
  if (UNSUPPORTED_LINE.test(text)) fail(line, `unsupported Markdown: "${text.trim()}"`, file);
}

/** One block's text with its **bold**, `code` and [links]; changelog.ts reads entries with it. */
export function parseInline(text: string, line: number, file?: string): LegalInline[] {
  const parts: LegalInline[] = [];
  const plain = (value: string) => {
    if (MARKUP.test(value)) {
      fail(line, `unsupported or broken formatting in "${value.trim()}"`, file);
    }
    if (value !== '') parts.push({ kind: 'text', text: value });
  };
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    plain(text.slice(last, match.index));
    const [, strong, code, linkText, href] = match;
    if (MARKUP.test(strong ?? linkText ?? ''))
      fail(line, 'bold text and links hold plain text only', file);
    if (strong !== undefined) parts.push({ kind: 'strong', text: strong });
    else if (code !== undefined) parts.push({ kind: 'code', text: code });
    else if (linkText !== undefined && href !== undefined) {
      if (!SAFE_HREF.test(href))
        fail(line, `links may go to a page, https: or mailto:, not ${href}`, file);
      parts.push({ kind: 'link', text: linkText, href });
    }
    last = match.index + match[0].length;
  }
  plain(text.slice(last));
  return parts;
}

/**
 * A heading's anchor: lower case, words joined by hyphens, accents dropped ("Who runs Attendo":
 * who-runs-attendo; "Café hours": cafe-hours).
 */
export function headingId(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Parses a docs/legal template; throws, naming the line, on anything it doesn't support. */
export function parseLegalMarkdown(source: string): LegalDocument {
  let title: string | undefined;
  const blocks: LegalBlock[] = [];
  const ids = new Set<string>();
  // Links to a heading on this page, checked once every heading is known.
  const anchors: { id: string; line: number }[] = [];
  // The block being read: a paragraph's lines, or a list's items with their lines.
  let paragraph: { lines: string[]; start: number } | undefined;
  let list: { items: { lines: string[]; start: number }[] } | undefined;

  const read = ({ lines, start }: { lines: string[]; start: number }) => {
    const content = parseInline(lines.join(' '), start);
    for (const part of content) {
      if (part.kind === 'link' && part.href.startsWith('#')) {
        anchors.push({ id: part.href.slice(1), line: start });
      }
    }
    return content;
  };

  const close = () => {
    if (paragraph) blocks.push({ kind: 'paragraph', content: read(paragraph) });
    if (list) blocks.push({ kind: 'list', items: list.items.map(read) });
    paragraph = undefined;
    list = undefined;
  };

  source.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    checkNoEmDash(raw, line);
    if (raw.trim() === '') {
      close();
      return;
    }
    const heading = /^(#{1,3}) (.+)$/.exec(raw);
    if (heading) {
      close();
      const [, marks = '', text = ''] = heading;
      if (MARKUP.test(text) || text.includes('#')) fail(line, 'titles and headings are plain text');
      if (marks.length === 1) {
        if (title !== undefined || blocks.length > 0) fail(line, 'the "#" title comes first, once');
        title = text;
        return;
      }
      if (title === undefined) fail(line, 'the document starts with a "#" title');
      const id = headingId(text);
      // Every letter and digit reaches the anchor, so a link to it spells the heading.
      const letters = text.normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
      if (id === '' || id.replaceAll('-', '').length !== letters.length) {
        fail(line, 'a heading is written in letters a to z and digits, which make its anchor');
      }
      if (ids.has(id)) fail(line, `two headings make the anchor #${id}`);
      ids.add(id);
      blocks.push({ kind: 'heading', level: marks.length === 2 ? 2 : 3, id, text });
      return;
    }
    checkSupportedLine(raw, line);
    if (title === undefined) fail(line, 'the document starts with a "#" title');
    if (raw.startsWith('- ')) {
      if (paragraph) fail(line, 'leave a blank line between a paragraph and a list');
      list ??= { items: [] };
      list.items.push({ lines: [raw.slice(2).trim()], start: line });
      return;
    }
    if (list) {
      const item = list.items.at(-1);
      if (/^\s+(?:[-*+]|\d+[.)])\s/.test(raw)) fail(line, "lists don't nest");
      if (!raw.startsWith('  ') || item === undefined) {
        fail(
          line,
          "indent a list item's next lines by two spaces, or end the list with a blank line",
        );
      }
      item.lines.push(raw.trim());
      return;
    }
    if (raw.startsWith(' ')) fail(line, 'only list items carry on indented lines');
    paragraph ??= { lines: [], start: line };
    paragraph.lines.push(raw.trim());
  });
  close();
  if (title === undefined) throw new Error('docs/legal: the document has no "#" title');
  for (const { id, line } of anchors) {
    if (!ids.has(id)) fail(line, `the link to #${id} names no heading on this page`);
  }
  return { title, blocks };
}

/** The template for /privacy or /terms, from docs/legal/ at the repository's root. */
export async function readLegalDocument(name: LegalDocumentName): Promise<LegalDocument> {
  // `next build` and Vitest both run in apps/web.
  const file = path.join(process.cwd(), '..', '..', 'docs', 'legal', `${name}.md`);
  return parseLegalMarkdown(await readFile(file, 'utf8'));
}
