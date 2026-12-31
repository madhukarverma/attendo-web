import type { Meta, StoryObj } from '@storybook/nextjs';
import { DayChip, DayMark, dayTint, type DayKind, type DayTint } from './day-kind';

// The kinds of day (5.5): the legend, and each kind's tint and mark on the page and on a card.

const WORDS: Record<DayTint, string> = {
  holiday: 'Holiday',
  exam: 'Exam',
  classes_start: 'Classes start',
  classes_end: 'Classes end',
  event: 'Event',
  deadline: 'Deadline',
  weekend: 'Weekend',
};
const TINTS = Object.keys(WORDS) as DayTint[];
const KINDS = TINTS.filter((tint): tint is DayKind => tint !== 'weekend');

const row = { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' } as const;

function Days() {
  return (
    <div style={row}>
      {TINTS.map((tint) => (
        <span
          key={tint}
          className={dayTint(tint)}
          style={{
            display: 'grid',
            justifyItems: 'center',
            gap: 'var(--space-1)',
            padding: 'var(--space-2)',
            borderRadius: 'var(--corner-10)',
          }}
        >
          {WORDS[tint]}
          <span style={{ ...row, gap: 2 }}>
            {KINDS.map((kind) => (
              <DayMark key={kind} kind={kind} />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div style={row}>
      {TINTS.map((tint) => (
        <DayChip key={tint} tint={tint}>
          {WORDS[tint]}
        </DayChip>
      ))}
    </div>
  );
}

const meta = { title: 'Components/DayKind', component: Legend } satisfies Meta<typeof Legend>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LegendOfKinds: Story = {};

/** Every mark on every tint, on --paper and on --surface: what the contrast check reads. */
export const MarksOnTints: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      <Days />
      <div style={{ padding: 'var(--space-4)', background: 'var(--surface)' }}>
        <Days />
      </div>
    </div>
  ),
};
