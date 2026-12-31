import {
  courseOutlook,
  displayPercent,
  statusLine,
  type Mark,
  type PercentDecimals,
  type SlotTimes,
} from '@attendo/core';
import { fill } from '../../../lib/copy';
import { formatTime } from '../../../lib/dates';
import { formatPercent } from '../../../lib/numbers';
import type { SubjectNumbers } from '../class-rows';
import type { ClassesCopy, MarkingCopy, SubjectCopy } from './copy';

// What a subject's numbers, marks and classes say (spec 8.4): on its card and its page, in the toast
// after a mark and to screen readers.

const LIST = new Intl.ListFormat('en-IN');

/** When a day's classes are, "9:00 AM to 10:00 AM and 2:00 PM to 3:00 PM"; empty for none. */
export function classTimesText(classes: readonly SlotTimes[], { timeRange }: ClassesCopy): string {
  const ranges = classes.map(({ startsAt, endsAt }) =>
    fill(timeRange, { start: formatTime(startsAt), end: formatTime(endsAt) }),
  );
  // A narrow card breaks the line between two classes, not inside one.
  return LIST.format(ranges.map((range) => range.replaceAll(' ', '\u00A0')));
}

/** "75%", or "75.0%" on the subject's page, rounded as 9.2 asks: never up to a target not met. */
export function percentText(
  { summary, targetPercent }: SubjectNumbers,
  decimals: PercentDecimals = 0,
): string {
  return formatPercent(displayPercent(summary.percent, targetPercent, decimals), decimals);
}

/** What it means (9.2), by the subject's own target: "Close to 75%". */
export function toneText(
  { tone, targetPercent }: SubjectNumbers,
  tones: MarkingCopy['tones'],
): string {
  return fill(tones[tone], { target: formatPercent(targetPercent) });
}

/** The status line (5.1): "Can miss 2". */
export function lineText({ summary }: SubjectNumbers, lines: MarkingCopy['lines']): string {
  const line = statusLine(summary);
  return fill(lines[line.kind], 'count' in line ? { count: String(line.count) } : {});
}

/** The outlook (5.1): "You can miss 5 of the 20 lectures left."; null without lecture hours. */
export function outlookText(
  { summary, targetPercent }: SubjectNumbers,
  copy: SubjectCopy['outlook'],
): string | null {
  const outlook = courseOutlook(summary, targetPercent);
  if (outlook === null) return null;
  const { left } = outlook;
  if (outlook.kind === 'canMiss') {
    if (left === 0) return copy.over;
    if (left === 1) return outlook.count === 0 ? copy.dontMissLast : copy.canMissLast;
    return fill(copy.canMiss, { count: String(outlook.count), left: String(left) });
  }
  const template = left === 0 ? copy.overAt : left === 1 ? copy.lastEndsAt : copy.endsAt;
  return fill(template, { left: String(left), percent: formatPercent(outlook.percent, 1) });
}

/** What a mark, or its undo, did to the subject's numbers: "DSA: 80%. Can miss 2". */
export function numbersText(
  numbers: SubjectNumbers,
  undone: boolean,
  copy: MarkingCopy,
  decimals?: PercentDecimals,
): string {
  return fill(undone ? copy.undone : copy.numbersOf, {
    name: numbers.shortName,
    percent: percentText(numbers, decimals),
    line: lineText(numbers, copy.lines),
  });
}

/** With "×2" for a double class. */
function timesText(text: string, mark: Mark | null, { twice }: MarkingCopy['marked']): string {
  return mark?.sessions === 2 ? fill(twice, { marked: text }) : text;
}

/** A mark by itself: "Present", or "Present ×2". */
export function markText(mark: Mark, copy: MarkingCopy): string {
  return timesText(copy.statuses[mark.status], mark, copy.marked);
}

/** The toast after a mark (ATT-F-030): "Marked DSA present ×2", or "Cleared DSA" for none. */
export function markedText(name: string, mark: Mark | null, copy: MarkingCopy['marked']): string {
  return timesText(fill(copy[mark === null ? 'cleared' : mark.status], { name }), mark, copy);
}
