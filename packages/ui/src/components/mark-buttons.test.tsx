// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MarkButtons, type MarkButtonsProps } from './mark-buttons';

// MarkButtons (8.4): what they say and what a press does, in jsdom (ADR-0030). Their look and the
// transitions themselves are e2e/stories.spec.ts's.

type Status = 'present' | 'absent';
const buttons = (props: Partial<MarkButtonsProps<Status>> = {}) => (
  <MarkButtons<Status>
    label="Maths, today"
    options={[
      { value: 'present', label: 'Present' },
      { value: 'absent', label: 'Absent' },
    ]}
    value={null}
    onPress={() => undefined}
    {...props}
  />
);

afterEach(cleanup);

describe('MarkButtons (8.4)', () => {
  it('A11Y-N-001 is a named group of buttons that say which one is pressed', () => {
    render(buttons({ value: 'absent' }));
    expect(screen.getByRole('group', { name: 'Maths, today' })).toBeTruthy();
    const all = screen.getAllByRole<HTMLButtonElement>('button');
    expect(all.map((button) => [button.textContent, button.ariaPressed, button.type])).toEqual([
      ['Present', 'false', 'button'],
      ['Absent', 'true', 'button'],
    ]);
  });

  it("ATT-F-010 every press counts, the pressed button's own too, so that can clear the mark", async () => {
    const onPress = vi.fn();
    render(buttons({ value: 'present', onPress }));
    for (const button of screen.getAllByRole('button')) await userEvent.setup().click(button);
    expect(onPress.mock.calls).toEqual([['present'], ['absent']]);
  });

  it('ATT-F-012 a day that cannot be marked disables every button', () => {
    render(buttons({ disabled: true }));
    for (const button of screen.getAllByRole<HTMLButtonElement>('button')) {
      expect(button.disabled).toBe(true);
    }
  });

  it('MOT-U-002 moves only after a press, and no longer once it shows another day', async () => {
    const { rerender } = render(buttons());
    const moves = () => screen.getByRole('group').classList.contains('ui-segmented--moves');
    expect(moves()).toBe(false);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Present' }));
    rerender(buttons({ value: 'present' }));
    expect(moves()).toBe(true);
    rerender(buttons({ label: 'Maths, yesterday' }));
    expect(moves()).toBe(false);
    // Back on the day of the press, too.
    rerender(buttons({ value: 'present' }));
    expect(moves()).toBe(false);
  });
});
