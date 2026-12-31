// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MonthGrid, type MonthDay } from './month-grid';

// MonthGrid (CAL-F-001) in jsdom (ADR-0030): what e2e/calendar.spec.ts can't show, which is where
// the focus goes when the screen around it does something else. The keys themselves are there.

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((short) => ({
  short,
  name: short,
}));
const MONTHS = [
  { name: 'Aug', lead: 5, length: 31 },
  { name: 'Sep', lead: 1, length: 30 },
];

function weeksOf(month: number): (MonthDay | null)[][] {
  const { name, lead, length } = MONTHS[month] ?? { name: '', lead: 0, length: 0 };
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, index) => {
    const day = String(index - lead + 1);
    if (index < lead || index >= lead + length) return null;
    return { date: `${name}-${day}`, day, label: `${day} ${name}` };
  });
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

function Demo({ turns = true, chosen = null }: { turns?: boolean; chosen?: string | null }) {
  const [month, setMonth] = useState(0);
  return (
    <>
      <MonthGrid
        label="Month"
        weekdays={WEEKDAYS}
        weeks={weeksOf(month)}
        chosen={chosen}
        today="Aug-19"
        onChoose={onChoose}
        onTurn={(by) => {
          if (turns) setMonth((now) => now + by);
        }}
      />
      <button
        type="button"
        onClick={() => {
          setMonth(1);
        }}
      >
        Next month
      </button>
    </>
  );
}
const onChoose = vi.fn();
const day = (name: string) => screen.getByRole('button', { name });
const tabStops = () =>
  screen
    .getAllByRole('button')
    .filter((button) => button.tabIndex === 0)
    .map((button) => button.ariaLabel ?? button.textContent);

afterEach(() => {
  cleanup();
  onChoose.mockReset();
});

describe('MonthGrid (CAL-F-001)', () => {
  it('A11Y-N-001 is one stop for the Tab key: the chosen day, else today, else the first', async () => {
    const { rerender } = render(<Demo />);
    expect(tabStops()).toEqual(['19 Aug', 'Next month']);
    rerender(<Demo chosen="Aug-5" />);
    expect(tabStops()).toEqual(['5 Aug', 'Next month']);
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(tabStops()).toEqual(['1 Sep', 'Next month']);
  });

  it('CAL-F-001 a press chooses its day', async () => {
    render(<Demo />);
    await userEvent.click(day('26 Aug'));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith('Aug-26');
  });

  it('CAL-F-001 a month that a button turns leaves the focus on the button, also after a key that turned nothing', async () => {
    const user = userEvent.setup();
    render(<Demo turns={false} />);
    day('31 Aug').focus();
    await user.keyboard('{ArrowRight}{PageDown}');
    expect(document.activeElement).toBe(day('31 Aug'));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(document.activeElement?.textContent).toBe('Next month');
    expect(day('1 Sep')).toBeTruthy();
  });

  it("A11Y-N-001 leaves the browser's own shortcuts alone", async () => {
    const user = userEvent.setup();
    render(<Demo />);
    day('19 Aug').focus();
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}{Control>}{Home}{/Control}x');
    expect(document.activeElement).toBe(day('19 Aug'));
  });
});
