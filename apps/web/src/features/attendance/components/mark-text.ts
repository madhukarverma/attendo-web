import { displayPercent, statusLine, type Mark } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { formatPercent } from '../../../lib/numbers';
import type { ClassRow } from '../class-rows';
import type { ClassesCopy } from './copy';

// What the Classes screen says of a subject (spec 8.4), on its card, in the toast after a mark and
// to screen readers.

/** "75%", rounded as 9.2 asks: never up to a target that isn't met. */
export function percentText({ summary, targetPercent }: ClassRow): string {
  return formatPercent(displayPercent(summary.percent, targetPercent, 0));
}

/** The status line (5.1): "Can miss 2". */
export function lineText({ summary }: ClassRow, lines: ClassesCopy['lines']): string {
  const line = statusLine(summary);
  return fill(lines[line.kind], 'count' in line ? { count: String(line.count) } : {});
}

/** What a mark, or its undo, did to the subject's numbers: "DSA: 80%. Can miss 2". */
export function numbersText(row: ClassRow, undone: boolean, copy: ClassesCopy): string {
  return fill(undone ? copy.undone : copy.numbersOf, {
    name: row.shortName,
    percent: percentText(row),
    line: lineText(row, copy.lines),
  });
}

/** The toast after a mark (ATT-F-030): "Marked DSA present ×2", or "Cleared DSA" for none. */
export function markedText(name: string, mark: Mark | null, copy: ClassesCopy['marked']): string {
  const marked = fill(copy[mark === null ? 'cleared' : mark.status], { name });
  return mark?.sessions === 2 ? fill(copy.twice, { marked }) : marked;
}
