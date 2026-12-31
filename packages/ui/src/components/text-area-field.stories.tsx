import type { Meta, StoryObj } from '@storybook/nextjs';
import { TextAreaField } from './text-area-field';

// TextAreaField with nothing in it yet, with more lines than it starts with, an error, and disabled.

const meta = {
  title: 'Components/TextAreaField',
  component: TextAreaField,
  args: { label: 'Note (optional)' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextAreaField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};

/** All five lines show. */
export const Grown: Story = {
  args: {
    defaultValue: 'Units 1 to 3\nBring a calculator\n\nHall B201, seat 14\nBe there by 9:15 AM',
  },
};

export const WithError: Story = {
  args: { defaultValue: 'Units 1 to 3', error: { message: 'Keep it to 500 characters.' } },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'Units 1 to 3' } };
