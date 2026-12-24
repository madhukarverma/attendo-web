import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { Button } from './button';
import { MarkButtons } from './mark-buttons';

// MarkButtons (8.4): the segmented control's look, with buttons that are pressed or not. Pressing
// the pressed one again clears it.

type Status = 'present' | 'absent' | 'no_class';

const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'no_class', label: 'No class' },
] as const;

function Demo({
  initial,
  disabled,
  width = 326,
}: {
  initial: Status | null;
  disabled?: boolean;
  width?: number;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div style={{ maxWidth: width }}>
      <MarkButtons
        label="Data Structures, 15 September"
        options={STATUSES}
        value={value}
        onPress={(pressed) => {
          setValue(pressed === value ? null : pressed);
        }}
        disabled={disabled}
      />
    </div>
  );
}

/** The same row on two days: the 15th is marked, the 16th isn't. */
function TwoDays() {
  const [marks, setMarks] = useState<Record<number, Status | null>>({ 15: 'present', 16: null });
  const [day, setDay] = useState(15);
  const value = marks[day] ?? null;
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 326 }}>
      <MarkButtons
        label={`Data Structures, ${String(day)} September`}
        options={STATUSES}
        value={value}
        onPress={(pressed) => {
          setMarks({ ...marks, [day]: pressed === value ? null : pressed });
        }}
      />
      <Button
        variant="secondary"
        onClick={() => {
          setDay(day === 15 ? 16 : 15);
        }}
      >
        The other day
      </Button>
    </div>
  );
}

const meta = {
  title: 'Components/MarkButtons',
  component: Demo,
  args: { initial: null },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NothingMarked: Story = {};

export const Marked: Story = { args: { initial: 'present' } };

/** A row on the narrowest phone (320 px): the longest label still fits beside its check. */
export const Narrow: Story = { args: { initial: 'no_class', width: 256 } };

export const Disabled: Story = { args: { disabled: true } };

export const MarkedAndDisabled: Story = { args: { initial: 'absent', disabled: true } };

/** Another day's marks show at once; only a press moves something. */
export const AnotherDay: Story = { render: () => <TwoDays /> };
