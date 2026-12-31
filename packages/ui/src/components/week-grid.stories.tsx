import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { WeekGrid, type WeekClass, type WeekDay } from './week-grid';

// WeekGrid (TT-F-001): an ordinary week with a free day, one with a Saturday lab and classes that
// overlap, long names, every subject colour (9.2) and a week without a class. The story checks open
// it on a phone too.

const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const clock = (minute: number) => {
  const hour = Math.floor(minute / 60);
  const rest = String(minute % 60).padStart(2, '0');
  return `${String(hour % 12 || 12)}:${rest} ${hour < 12 ? 'AM' : 'PM'}`;
};
const at = (time: string) => {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return hour * 60 + minute;
};

/** Subject, its colour, start, end and room. */
type Row = [name: string, color: number, from: string, to: string, room?: string];

function week(rows: readonly (readonly Row[])[]): WeekDay[] {
  return rows.map((classes, index) => ({
    value: String(index + 1),
    short: (NAMES[index] ?? '').slice(0, 3),
    name: NAMES[index] ?? '',
    classes: classes.map(([name, color, from, to, room], place): WeekClass => ({
      id: `${String(index + 1)}-${String(place)}`,
      name,
      time: `${clock(at(from))} to ${clock(at(to))}`,
      room,
      color: `var(--subject-${String(color)})`,
      start: at(from),
      end: at(to),
    })),
  }));
}

const ORDINARY = week([
  [
    ['DSA', 0, '09:20', '10:10', 'B201'],
    ['DBMS', 1, '10:30', '11:20', 'B201'],
    ['Maths', 2, '11:20', '12:10', 'A104'],
  ],
  [
    ['OS', 3, '09:20', '10:10', 'B202'],
    ['DSA lab', 0, '13:30', '16:00', 'Computer Centre'],
  ],
  [],
  [
    ['Maths', 2, '10:30', '11:20', 'A104'],
    ['OS', 3, '11:20', '12:10', 'B202'],
    ['DBMS', 1, '14:00', '14:50'],
  ],
  [
    ['DBMS', 1, '09:20', '10:10', 'B201'],
    ['DSA', 0, '10:30', '11:20', 'B201'],
  ],
]);

const SATURDAY = week([
  [
    ['DSA', 0, '09:00', '11:00', 'B201'],
    ['DBMS', 1, '10:00', '11:30', 'B202'],
    ['Maths', 2, '11:30', '12:20', 'A104'],
  ],
  [['OS', 3, '09:00', '09:50', 'B202']],
  [['Maths', 2, '10:00', '10:50', 'A104']],
  [['OS', 3, '09:00', '09:50', 'B202']],
  [['DBMS', 1, '10:00', '10:50', 'B201']],
  [['DSA lab', 0, '09:00', '12:00', 'Computer Centre']],
]);

const LONG = week([
  [
    ['Mathematical Foundations of Computer Applications', 2, '09:00', '09:50', 'Orion F18'],
    ['Quiz', 4, '09:55', '10:10', 'A104'],
  ],
  [['Professional Communication', 5, '09:00', '09:50', 'Lecture Hall Complex, room 204']],
  [['OS', 3, '09:00', '09:50', 'B202']],
  [],
  [],
]);

const COLOURS = week([
  [
    ['One', 0, '09:00', '10:00', 'A101'],
    ['Two', 1, '10:00', '11:00', 'A102'],
  ],
  [
    ['Three', 2, '09:00', '10:00', 'A103'],
    ['Four', 3, '10:00', '11:00', 'A104'],
  ],
  [
    ['Five', 4, '09:00', '10:00', 'A105'],
    ['Six', 5, '10:00', '11:00', 'A106'],
  ],
  [
    ['Seven', 6, '09:00', '10:00', 'A107'],
    ['Eight', 7, '10:00', '11:00', 'A108'],
  ],
  [],
]);

function Demo({ days, today, opened = '1' }: { days: WeekDay[]; today?: string; opened?: string }) {
  const [day, setDay] = useState(opened);
  const [pressed, setPressed] = useState('none');
  return (
    <>
      <WeekGrid
        days={days}
        today={today}
        day={day}
        onDay={setDay}
        dayLabel="Day"
        noClasses="No classes"
        formatHour={(hour) => clock(hour * 60).replace(':00', '')}
        onPress={setPressed}
      />
      <p>Pressed: {pressed}</p>
    </>
  );
}

const meta = {
  title: 'Components/WeekGrid',
  component: Demo,
  args: { days: ORDINARY, today: '2' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OrdinaryWeek: Story = {};

export const SaturdayAndOverlap: Story = { args: { days: SATURDAY, today: '6' } };

export const LongNames: Story = { args: { days: LONG, today: undefined } };

export const SubjectColours: Story = { args: { days: COLOURS, today: undefined } };

/** The day that phones open here has no classes. */
export const FreeDay: Story = { args: { opened: '3' } };

export const NoClasses: Story = { args: { days: week([[], [], [], [], []]) } };
