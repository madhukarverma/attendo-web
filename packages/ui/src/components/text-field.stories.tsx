import type { Meta, StoryObj } from '@storybook/nextjs';
import { TextField } from './text-field';

// TextField at rest, with a helper line, with an error and its code (9.6, 9.12), and disabled.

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
