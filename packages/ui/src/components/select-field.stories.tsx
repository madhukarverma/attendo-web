import type { Meta, StoryObj } from '@storybook/nextjs';
import { SelectField } from './select-field';

// SelectField with nothing chosen yet, with a choice, a helper line, an error, and disabled.

const meta = {
  title: 'Components/SelectField',
  component: SelectField,
  args: {
    label: 'Subject',
    defaultValue: '',
    children: (
      <>
        <option value="">Choose a subject</option>
        <option value="dsa">Data Structures and Algorithms</option>
        <option value="dbms">Database Management Systems</option>
        <option value="maths">Mathematical Foundations of Computer Applications</option>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SelectField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NothingChosen: Story = {};

export const Chosen: Story = { args: { defaultValue: 'dsa' } };

/** The caret keeps its room. */
export const LongChoice: Story = {
  args: { defaultValue: 'maths', helper: 'Only this semester\u2019s subjects.' },
};

export const WithError: Story = { args: { error: { message: 'Choose a subject.' } } };

export const Disabled: Story = { args: { disabled: true, defaultValue: 'dbms' } };
