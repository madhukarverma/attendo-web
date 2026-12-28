import { UserIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { Avatar } from './avatar';
import { IconButton } from './icon-button';
import { Spinner } from './spinner';

// Avatar (8.3): the first letter of the student's name, on the button that opens their menu. Until
// the name is known a person stands in for it, and while something is on its way, a spinner.

const FACES = [
  { label: 'With a letter', face: 'A' },
  { label: 'Before the name is known', face: <UserIcon size={20} weight="bold" /> },
  { label: 'While something is on its way', face: <Spinner /> },
];

const meta = {
  title: 'Components/Avatar',
  component: Avatar,
  args: { children: 'A' },
  render: () => (
    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
      {FACES.map(({ label, face }) => (
        <IconButton key={label} label={label} icon={<Avatar>{face}</Avatar>} />
      ))}
    </div>
  ),
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InAButton: Story = {};
