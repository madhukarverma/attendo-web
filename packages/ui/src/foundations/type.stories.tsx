import type { Meta, StoryObj } from '@storybook/nextjs';
import type { CSSProperties } from 'react';

/** The 9.3 type styles, in the order of the spec table. */
const STYLES = [
  'display',
  'h1',
  'h2',
  'h3',
  'body',
  'body-strong',
  'small',
  'caption',
  'number-xl',
] as const;

function styleOf(name: (typeof STYLES)[number]): CSSProperties {
  return {
    margin: 0,
    fontFamily: `var(--type-${name}-face)`,
    fontSize: `var(--type-${name}-size)`,
    lineHeight: `var(--type-${name}-leading)`,
    letterSpacing: `var(--type-${name}-tracking)`,
    fontWeight: `var(--type-${name}-weight)`,
    fontVariantNumeric: name === 'number-xl' ? 'tabular-nums' : undefined,
  };
}

const label: CSSProperties = {
  fontFamily: 'var(--face-code)',
  fontSize: 'var(--type-caption-size)',
  color: 'var(--ink-2)',
};

function Scale() {
  return (
    <div style={{ display: 'grid', gap: 'var(--space-6)' }}>
      {STYLES.map((name) => (
        <div key={name}>
          <div style={label}>{name}</div>
          <p style={styleOf(name)}>{name === 'number-xl' ? '87.5%' : 'Attendance 75% rule'}</p>
        </div>
      ))}
    </div>
  );
}

const meta = {
  title: 'Foundations/Type',
  parameters: { docs: { description: { component: 'Spec 9.3 faces and type scale.' } } },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

/** Every type style (9.3). The display face falls back to the body stack outside the app. */
export const TypeScale: Story = { render: () => <Scale /> };
