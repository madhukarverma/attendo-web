import type { Meta, StoryObj } from '@storybook/nextjs';
import { TextField } from './text-field';

// TextField at rest, with a helper line, with an error and its code (9.6, 9.12), and disabled; and
// the browser's own time and date controls in its look.

const meta = {
  title: 'Components/TextField',
  component: TextField,
  args: { label: 'Email', type: 'email', autoComplete: 'email' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};

export const WithHelper: Story = {
  args: {
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    helper: 'At least 10 characters.',
  },
};

export const WithError: Story = {
  args: {
    defaultValue: 'student@',
    error: { message: 'Enter an email address like name@example.com.', code: 'AUTH-101' },
  },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'student@example.com' } };

export const Time: Story = {
  args: { label: 'Starts at', type: 'time', autoComplete: 'off', defaultValue: '10:00' },
};

export const TimeWithError: Story = {
  args: {
    ...Time.args,
    label: 'Ends at',
    defaultValue: '09:50',
    error: { message: 'The start time must be before the end time.', code: 'TT-401' },
  },
};

export const DateNotChosen: Story = {
  args: { label: 'First day', type: 'date', autoComplete: 'off' },
};
