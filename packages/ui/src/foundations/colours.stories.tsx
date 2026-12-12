import type { Meta, StoryObj } from '@storybook/nextjs';
import type { CSSProperties } from 'react';

import { COLOR_TOKENS, CONTRAST_PAIRS, SUBJECT_TOKENS } from '../color/tokens';
import { ThemePanels } from './theme-panels';

const grid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
  gap: 'var(--space-3)',
};

const swatch: CSSProperties = {
  height: 'var(--space-12)',
  borderRadius: 'var(--corner-10)',
  border: '2px solid var(--line)',
};

const label: CSSProperties = {
  marginTop: 'var(--space-1)',
  fontFamily: 'var(--face-code)',
  fontSize: 'var(--type-caption-size)',
};

function Swatches({ names }: { readonly names: readonly string[] }) {
  return (
    <div style={grid}>
      {names.map((name) => (
        <figure key={name} style={{ margin: 0 }}>
          <div style={{ ...swatch, background: `var(--${name})` }} />
          <figcaption style={label}>--{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Pairs() {
  return (
    <div style={grid}>
      {CONTRAST_PAIRS.map((pair) => (
        <figure key={`${pair.foreground}/${pair.background}`} style={{ margin: 0 }}>
          <div
            style={{
              ...swatch,
              display: 'grid',
              placeItems: 'center',
              background: `var(--${pair.background})`,
              color: `var(--${pair.foreground})`,
              fontWeight: 'var(--type-body-strong-weight)',
              // 3:1 pairs are for large text and UI parts (WCAG 1.4.3, 1.4.11): show them large.
              fontSize: pair.minimum === 3 ? 'var(--type-h2-size)' : undefined,
            }}
          >
            Aa {pair.minimum}:1
          </div>
          <figcaption style={label}>
            {pair.foreground} on {pair.background}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

const meta = {
  title: 'Foundations/Colours',
  parameters: { docs: { description: { component: 'Spec 9.2 colour tokens, both themes.' } } },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

/** Every theme colour token (9.2). */
export const Tokens: Story = {
  render: () => <ThemePanels>{() => <Swatches names={COLOR_TOKENS} />}</ThemePanels>,
};

/** Subject colours (9.2): marks only, never text. */
export const Subjects: Story = {
  render: () => <ThemePanels>{() => <Swatches names={SUBJECT_TOKENS} />}</ThemePanels>,
};

/** The pairs the contrast test checks (A11Y-N-002), drawn in each theme. */
export const ContrastPairs: Story = {
  render: () => <ThemePanels>{() => <Pairs />}</ThemePanels>,
};
