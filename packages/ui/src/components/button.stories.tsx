import {
  ArrowClockwiseIcon,
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  CheckIcon,
  PlusIcon,
} from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { Button } from './button';
import { IconButton } from './icon-button';

// Every Button state of spec 9.6: the four variants, the small size, with an icon, disabled, off
// for now and loading. The story checks (e2e/stories.spec.ts) measure the 48 px and 40 px heights and the
// 44 px hit area of the small one.

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Mark present' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Secondary: Story = { args: { variant: 'secondary', children: 'Not now' } };

export const Ghost: Story = { args: { variant: 'ghost', children: 'Skip' } };

export const Danger: Story = { args: { variant: 'danger', children: 'Delete subject' } };

export const Small: Story = { args: { size: 'sm', children: 'Edit' } };

export const WithIcon: Story = {
  args: { icon: <PlusIcon size={20} weight="bold" aria-hidden />, children: 'Add subject' },
};

export const Disabled: Story = { args: { disabled: true } };

export const Loading: Story = { args: { loading: true, children: 'Saving' } };

export const LoadingWithIcon: Story = {
  args: {
    loading: true,
    icon: <CheckIcon size={20} weight="bold" aria-hidden />,
    children: 'Saving',
  },
};

export const Icon: StoryObj<typeof IconButton> = {
  render: () => (
    <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
      <IconButton label="Try again" icon={<ArrowClockwiseIcon size={24} weight="bold" />} />
      <IconButton
        label="Add subject"
        variant="secondary"
        icon={<PlusIcon size={24} weight="bold" />}
      />
      <IconButton label="Done" variant="primary" icon={<CheckIcon size={24} weight="bold" />} />
    </div>
  ),
};

/** Nothing to do for now: `aria-disabled` looks as `disabled` does, and keeps the focus. */
export const IconOff: StoryObj<typeof IconButton> = {
  render: () => (
    <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
      <IconButton
        aria-disabled
        label="Undo"
        variant="secondary"
        icon={<ArrowUUpLeftIcon size={24} weight="bold" />}
      />
      <IconButton
        aria-disabled
        label="Done"
        variant="primary"
        icon={<CheckIcon size={24} weight="bold" />}
      />
      <IconButton
        disabled
        label="Redo"
        variant="secondary"
        icon={<ArrowUUpRightIcon size={24} weight="bold" />}
      />
    </div>
  ),
};
