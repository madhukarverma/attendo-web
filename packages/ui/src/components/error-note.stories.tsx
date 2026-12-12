import type { Meta, StoryObj } from '@storybook/nextjs';
import { Button } from './button';
import { ErrorNote } from './error-note';

// ErrorNote (9.6, 9.12): in place of what failed, with its code, a report link and a retry.

const meta = {
  title: 'Components/ErrorNote',
  component: ErrorNote,
  args: { message: 'Something went wrong on our side. Try again in a minute.', code: 'SYS-500' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 420 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ErrorNote>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MessageOnly: Story = {};

export const WithReport: Story = {
  args: { report: { href: '#report', label: 'Report this problem' } },
};

export const WithRetryAndReport: Story = {
  args: {
    report: { href: '#report', label: 'Report this problem' },
    action: (
      <Button size="sm" variant="secondary">
        Try again
      </Button>
    ),
  },
};

export const Announced: Story = {
  args: { message: 'You are offline. Changes will sync later.', code: 'SYNC-701', announce: true },
};
