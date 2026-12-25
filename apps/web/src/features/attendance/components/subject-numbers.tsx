import { displayPercent } from '@attendo/core';
import { Card } from '@attendo/ui/components/card';
import { ProgressBar } from '@attendo/ui/components/progress-bar';
import { formatPercent } from '../../../lib/numbers';
import { subjectColor } from '../../../lib/subject-color';
import type { SubjectNumbers } from '../class-rows';
import type { SubjectCopy } from './copy';
import { lineText, outlookText, percentText } from './mark-text';
import { ToneChip } from './tone-chip';

/** How a subject stands (spec 8.4): the large percent, the status line and the outlook (5.1), and
 * the numbers behind them. The bar has the subject's own colour and its target. */
export function NumbersCard({
  copy,
  numbers,
  colorIndex,
}: {
  copy: SubjectCopy;
  numbers: SubjectNumbers;
  colorIndex: number;
}) {
  const { summary, targetPercent } = numbers;
  const outlook = outlookText(numbers, copy.outlook);
  const counts = [
    [copy.counts.present, summary.present],
    [copy.counts.absent, summary.absent],
    [copy.counts.held, summary.held],
    [copy.counts.target, formatPercent(targetPercent)],
  ] as const;
  return (
    <Card className="flex flex-col gap-4">
      <p className="font-display text-number-xl tabular-nums">{percentText(numbers, 1)}</p>
      <div className="flex flex-wrap items-center gap-2">
        <ToneChip tone={numbers.tone} targetPercent={targetPercent} labels={copy.tones} />
        <p>{lineText(numbers, copy.lines)}</p>
      </div>
      <ProgressBar
        value={displayPercent(summary.percent, targetPercent, 1)}
        color={subjectColor(colorIndex)}
        target={targetPercent}
      />
      {outlook !== null && <p>{outlook}</p>}
      <dl className="grid grid-cols-4 gap-2">
        {counts.map(([name, value]) => (
          <div key={name} className="flex flex-col">
            <dt className="text-small text-ink-2">{name}</dt>
            <dd className="font-display text-h3 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
