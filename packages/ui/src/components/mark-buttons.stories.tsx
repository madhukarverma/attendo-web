import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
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
