import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import type { DayKind, DayTint } from './day-kind';
import { MonthGrid, type MonthDay } from './month-grid';

// MonthGrid (CAL-F-001) on the college's own dates: a month of 5 weeks, one of 6, today, the chosen
// day, and days with more on them than there is room for. Turning is real: the arrows and Page Down
// lead from one month to the next.

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
  (name) => ({ short: name.slice(0, 3), name }),
);
const MONTHS = ['August', 'September', 'October', 'November', 'December'];
interface Entry {
  from: string;
  to?: string;
  kind: DayKind;
  title: string;
}

const EVENTS: Entry[] = [
  { from: '2026-08-13', kind: 'classes_start', title: 'Classes start' },
  { from: '2026-08-15', kind: 'holiday', title: 'Independence Day' },
  { from: '2026-08-21', kind: 'deadline', title: 'Course registration ends' },
  { from: '2026-08-26', kind: 'holiday', title: 'Milad-un-Nabi' },
  { from: '2026-08-28', to: '2026-08-30', kind: 'event', title: 'Department fest' },
  { from: '2026-09-14', kind: 'holiday', title: 'Ganesh Chaturthi' },
  { from: '2026-11-25', kind: 'classes_end', title: 'Classes end' },
  { from: '2026-11-30', to: '2026-12-09', kind: 'exam', title: 'End semester exams' },
];
const CROWDED: Entry[] = [
  { from: '2026-08-26', kind: 'exam', title: '1st Assessment' },
  { from: '2026-08-26', kind: 'exam', title: 'Lab exam' },
  { from: '2026-08-26', kind: 'event', title: 'Guest lecture' },
  { from: '2026-08-26', kind: 'deadline', title: 'Lab record' },
];

const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** What the app works out with its own rules (packages/core). */
function weeksOf(month: number, events: readonly Entry[]) {
  // The months count from August.
  const first = Date.UTC(2026, 7 + month, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(2026, 8 + month, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((lead + length) / 7) }, (_week, row) =>
    WEEKDAYS.map(({ short }, column): MonthDay | null => {
      const place = row * 7 + column - lead;
      if (place < 0 || place >= length) return null;
      const date = iso(first + place * DAY_MS);
      const on = events.filter(({ from, to = from }) => from <= date && date <= to);
      const tint: DayTint | null = on[0]?.kind ?? (column > 4 ? 'weekend' : null);
      return {
        date,
        day: String(place + 1),
        label: [
          short,
          `${String(place + 1)} ${MONTHS[month] ?? ''}`,
          ...on.map((one) => one.title),
        ].join(', '),
        tint,
        marks: on.map(({ kind }) => kind),
      };
    }),
  );
}

interface DemoProps {
  /** 0 for August 2026. */
  month: number;
  opened: string | null;
  events?: readonly Entry[];
}

function Demo({ month, opened, events = EVENTS }: DemoProps) {
  const [shown, setShown] = useState(month);
  const [chosen, setChosen] = useState(opened);
  const label = `${MONTHS[shown] ?? ''} 2026`;
  return (
    <div style={{ maxWidth: 480 }}>
      <button type="button">Before</button>
      <p>
        {label}, {chosen ?? 'no day'} chosen
      </p>
      <MonthGrid
        label={label}
        weekdays={WEEKDAYS}
        weeks={weeksOf(shown, events)}
        chosen={chosen}
        today="2026-08-19"
        onChoose={setChosen}
        onTurn={(by) => {
          setShown((now) => now + by);
        }}
      />
      <button
        type="button"
        onClick={() => {
          setShown((now) => now + 1);
        }}
      >
        Next month
      </button>
    </div>
  );
}

const meta = {
  title: 'Components/MonthGrid',
  component: Demo,
  args: { month: 0, opened: '2026-08-26' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** August 2026 takes six weeks; today is the 19th. */
export const SixWeeks: Story = {};

export const TodayChosen: Story = { args: { opened: '2026-08-19' } };

/** An exam over the end of a month; nothing chosen, and today is elsewhere. */
export const ExamWeek: Story = { args: { month: 4, opened: null } };

/** Four kinds on the 26th, one of them twice: three marks. */
export const CrowdedDay: Story = { args: { opened: null, events: [...EVENTS, ...CROWDED] } };
