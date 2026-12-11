import type { Meta, StoryObj } from '@storybook/nextjs';
import type { CSSProperties } from 'react';

import { RADIUS_SCALE } from '../shape/concentric';
import { ThemePanels } from './theme-panels';

/** The 9.4 spacing steps: --space-N is N x 4 px. */
const SPACE_STEPS = [1, 2, 3, 4, 6, 8, 12, 16] as const;

/** The 9.5 depth tokens. */
const DEPTHS = ['depth-button', 'depth-button-pressed', 'depth-card', 'depth-overlay'] as const;

const label: CSSProperties = {
  fontFamily: 'var(--face-code)',
  fontSize: 'var(--type-caption-size)',
};

const box: CSSProperties = {
  width: 'var(--space-16)',
  height: 'var(--space-16)',
  background: 'var(--surface)',
  border: '2px solid var(--ink)',
};

const wrap: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)' };

function Spacing() {
  return (
    <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
      {SPACE_STEPS.map((step) => (
        <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <span style={{ ...label, width: 'var(--space-16)' }}>--space-{step}</span>
          <div
            style={{
              width: `var(--space-${String(step)})`,
              height: 'var(--space-4)',
              background: 'var(--brand)',
            }}
          />
        </div>
      ))}
    </div>
  );
}

function Radius() {
  return (
    <div style={wrap}>
      {RADIUS_SCALE.map((radius) => (
        <figure key={radius} style={{ margin: 0 }}>
          <div style={{ ...box, borderRadius: `var(--corner-${String(radius)})` }} />
          <figcaption style={label}>--corner-{radius}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Depth() {
  return (
    <div style={wrap}>
      {DEPTHS.map((depth) => (
        <figure key={depth} style={{ margin: 0 }}>
          <div style={{ ...box, borderRadius: 'var(--corner-16)', boxShadow: `var(--${depth})` }} />
          <figcaption style={{ ...label, marginTop: 'var(--space-3)' }}>--{depth}</figcaption>
        </figure>
      ))}
    </div>
  );
}

const meta = {
  title: 'Foundations/Space, radius and depth',
  parameters: { docs: { description: { component: 'Spec 9.4 spacing and 9.5 shape.' } } },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

/** The spacing scale (9.4). No other values exist. */
export const SpacingScale: Story = { render: () => <Spacing /> };

/** The radius scale (9.5). Nested boxes use innerRadius() (DS-U-001). */
export const RadiusScale: Story = { render: () => <Radius /> };

/** Depth (9.5): hard ink shadows that follow the theme. */
export const DepthTokens: Story = {
  render: () => <ThemePanels>{() => <Depth />}</ThemePanels>,
};
