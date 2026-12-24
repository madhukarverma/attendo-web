import type { Meta, StoryObj } from '@storybook/nextjs';
import { useRef, type CSSProperties } from 'react';

import {
  MOTION_MODE_NAMES,
  MOTION_MODES,
  type MotionMode,
  type MotionTokens,
} from '../motion/modes';

const cell: CSSProperties = {
  padding: 'var(--space-2) var(--space-3)',
  borderBottom: '1px solid var(--line)',
  textAlign: 'left',
  fontSize: 'var(--type-small-size)',
};

const code: CSSProperties = {
  fontFamily: 'var(--face-code)',
  fontSize: 'var(--type-caption-size)',
};

function describe(tokens: MotionTokens): [string, string][] {
  const spring = (name: keyof MotionTokens['spring']) => {
    const value = tokens.spring[name];
    return `spring, ${String(value.visualDuration * 1000)} ms, bounce ${String(value.bounce)}`;
  };
  const timed = (value: MotionTokens['enter']) =>
    `${String(value.duration * 1000)} ms, cubic-bezier(${value.ease.join(', ')})`;
  return [
    ['enabled', String(tokens.enabled)],
    ['snappy', spring('snappy')],
    ['settle', spring('settle')],
    ['release', spring('release')],
    ['enter', timed(tokens.enter)],
    ['exit', timed(tokens.exit)],
    ['tab', timed(tokens.tab)],
    ['mark', timed(tokens.mark)],
    ['finish', timed(tokens.finish)],
    ['idle', String(tokens.idle)],
  ];
}

function Table() {
  return (
    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
      <thead>
        <tr>
          <th style={cell}>Token</th>
          {MOTION_MODE_NAMES.map((mode) => (
            <th key={mode} style={cell}>
              {mode}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {describe(MOTION_MODES.apple).map(([token], row) => (
          <tr key={token}>
            <td style={{ ...cell, ...code }}>{token}</td>
            {MOTION_MODE_NAMES.map((mode) => (
              <td key={mode} style={{ ...cell, ...code }}>
                {describe(MOTION_MODES[mode])[row]?.[1]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Plays the enter timing on a card, so each mode can be felt. None is instant. */
function EnterDemo({ mode }: { readonly mode: MotionMode }) {
  const card = useRef<HTMLDivElement>(null);
  const { enter, enabled } = MOTION_MODES[mode];
  const play = () => {
    card.current?.animate(
      [
        { opacity: 0, transform: 'translateY(12px) scale(0.98)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: enabled ? enter.duration * 1000 : 0,
        easing: `cubic-bezier(${enter.ease.join(', ')})`,
      },
    );
  };
  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)', justifyItems: 'start' }}>
      <button
        type="button"
        onClick={play}
        style={{
          font: 'inherit',
          fontWeight: 'var(--type-body-strong-weight)',
          padding: 'var(--space-2) var(--space-4)',
          borderRadius: 'var(--corner-full)',
          border: '2px solid var(--ink)',
          background: 'var(--brand)',
          color: 'var(--on-brand)',
          boxShadow: 'var(--depth-button)',
        }}
      >
        Play enter ({mode})
      </button>
      <div
        ref={card}
        style={{
          width: '240px',
          padding: 'var(--space-4)',
          borderRadius: 'var(--corner-16)',
          border: '2px solid var(--ink)',
          background: 'var(--surface)',
          boxShadow: 'var(--depth-card)',
        }}
      >
        A card appearing
      </div>
    </div>
  );
}

const meta = {
  title: 'Foundations/Motion',
  parameters: {
    docs: { description: { component: 'Spec 9.8 motion registry: Apple and None (SET-F-030).' } },
  },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

/** Every token of every mode, read from the registry. */
export const Tokens: Story = { render: () => <Table /> };

/** Apple mode's enter timing: 200 ms ease-out. */
export const EnterApple: Story = { render: () => <EnterDemo mode="apple" /> };

/** None mode: the same change, instant. */
export const EnterNone: Story = { render: () => <EnterDemo mode="none" /> };
