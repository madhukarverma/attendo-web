// @vitest-environment jsdom
import { UserIcon, UsersThreeIcon } from '@phosphor-icons/react/ssr';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi, type Mock } from 'vitest';
import { Button } from './button';
import { IconButton } from './icon-button';
import { Menu, type MenuProps } from './menu';
import { MotionRoot } from './motion-root';
import { Sheet, SheetFoot } from './sheet';

// What the panels over the page, the sheet and the menu (9.6), do with presses, keys and fingers,
// in jsdom (ADR-0030). It has no layout and no transitions: the tests give the sheet its heights,
// and both panels leave at once. Their sizes, motion and real fingers are e2e/panels.spec.ts's.

/** The handle's height: 0 on wide screens, where it isn't shown. */
let handle = 4;
let now = 0;

beforeEach(() => {
  handle = 4;
  now = 0;
  Element.prototype.getAnimations = () => [];
  HTMLElement.prototype.setPointerCapture = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function height(
    this: HTMLElement,
  ) {
    return this.className === 'ui-sheet__handle' ? handle : 400;
  });
  // An event at 0 would count as one without a time.
  vi.spyOn(Event.prototype, 'timeStamp', 'get').mockImplementation(() => 1_000 + now);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Lets a panel that has been closed leave, and Motion draw. */
const settle = () =>
  act(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });

describe('Sheet (9.6)', () => {
  /** A form's first field, which takes the focus itself. */
  function Field() {
    const field = useRef<HTMLInputElement>(null);
    useEffect(() => {
      field.current?.focus();
    }, []);
    return <input ref={field} aria-label="Name" />;
  }

  function Demo({ onClose, refuses = false }: { onClose: () => void; refuses?: boolean }) {
    const [open, setOpen] = useState(false);
    const button = useRef<HTMLButtonElement>(null);
    return (
      <MotionRoot mode="none">
        <Button
          ref={button}
          onClick={() => {
            setOpen(true);
          }}
        >
          Add subject
        </Button>
        <Sheet
          open={open}
          onClose={() => {
            onClose();
            if (!refuses) setOpen(false);
          }}
          title="New subject"
          closeLabel="Close"
          opener={button}
        >
          <Field />
        </Sheet>
      </MotionRoot>
    );
  }

  /** Opens it, and says how often it has asked to be closed. */
  async function opened(refuses = false) {
    const onClose = vi.fn();
    render(<Demo onClose={onClose} refuses={refuses} />);
    const button = screen.getByRole('button', { name: 'Add subject' });
    await userEvent.click(button);
    return { onClose, button, dialog: screen.getByRole('dialog', { name: 'New subject' }) };
  }

  it('opens with its title, and leaves when it is closed, back to its button', async () => {
    const { onClose, button, dialog } = await opened();
    const field = screen.getByRole('textbox', { name: 'Name' });
    expect(dialog.contains(field)).toBe(true);
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button);
  });

  it('asks once for each way to close it, and stays while the app keeps it open', async () => {
    const { onClose } = await opened(true);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
    // Radix hears presses anywhere on the page; only the scrim's count.
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    await settle();
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(document.querySelector('.ui-scrim') ?? document.body);
    expect(onClose).toHaveBeenCalledTimes(3);
    await settle();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  /** A finger on the sheet's title: down, then at these places (px, ms), then up. */
  function pull(places: [y: number, at: number][], end = fireEvent.pointerUp, isPrimary = true) {
    const title = screen.getByText('New subject');
    const finger = { pointerId: 1, isPrimary, button: 0, buttons: 1 };
    fireEvent.pointerDown(title, { ...finger, clientY: 0 });
    let last = 0;
    for (const [clientY, at] of places) {
      now = at;
      last = clientY;
      fireEvent.pointerMove(title, { ...finger, clientY });
    }
    end(title, { ...finger, clientY: last });
  }

  it('is pulled down by its top part, past its middle or with a flick', async () => {
    const { onClose } = await opened(true);
    // Slowly, not far enough; then far enough.
    pull([
      [150, 500],
      [150, 900],
    ]);
    expect(onClose).not.toHaveBeenCalled();
    pull([
      [210, 500],
      [210, 900],
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
    // Fast; then back up again.
    pull([
      [40, 916],
      [90, 932],
    ]);
    expect(onClose).toHaveBeenCalledTimes(2);
    pull([
      [300, 1_100],
      [200, 1_132],
      [100, 1_164],
    ]);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('goes with the finger, and goes back when it stays open', async () => {
    const { dialog } = await opened(true);
    const title = screen.getByText('New subject');
    fireEvent.pointerDown(title, { pointerId: 1, isPrimary: true, button: 0, clientY: 10 });
    fireEvent.pointerMove(title, { pointerId: 1, buttons: 1, clientY: 110 });
    // Another finger moves nothing.
    fireEvent.pointerMove(title, { pointerId: 2, buttons: 1, clientY: 300 });
    await settle();
    expect(dialog.style.transform).toBe('translateY(25%)');
    fireEvent.pointerUp(title, { pointerId: 1, clientY: 110 });
    await settle();
    expect(dialog.style.transform).toBe('translateY(0%)');
  });

  it('is not closed by a second finger, by a pull the browser took over, or on wide screens', async () => {
    const { onClose } = await opened(true);
    pull([[390, 500]], fireEvent.pointerUp, false);
    pull([[390, 1_000]], fireEvent.pointerCancel);
    handle = 0;
    pull([[390, 1_500]]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('A11Y-N-001 knows how tall its foot is, for as long as it has one', () => {
    // It tells the first size too, once it watches.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(readonly observe: () => void) {}
        disconnect = vi.fn();
      },
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const body = (foot: boolean) => (
      <div className="ui-sheet__body">{foot && <SheetFoot>Save</SheetFoot>}</div>
    );
    const { container, rerender } = render(body(true));
    const known = () =>
      container
        .querySelector<HTMLElement>('.ui-sheet__body')
        ?.style.getPropertyValue('--sheet-foot');
    expect(known()).toBe('400px');
    rerender(body(false));
    expect(known()).toBe('');
  });
});

describe('Menu (9.6)', () => {
  function shown(more: Partial<MenuProps> = {}, onSelect = vi.fn()) {
    render(
      <Menu
        trigger={<IconButton label="Your account" icon={<UserIcon size={24} />} />}
        groups={[
          [{ href: '#groups', label: 'Groups', icon: UsersThreeIcon }],
          [{ label: 'Sign out', icon: UserIcon, onSelect }],
        ]}
        {...more}
      />,
    );
    return { onSelect, button: screen.getByRole('button', { name: 'Your account' }) };
  }

  function opened(onSelect?: Mock) {
    const { button, ...rest } = shown({}, onSelect);
    // On the click, not on the way down: a finger's click would land beside the open menu.
    fireEvent.pointerDown(button);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(button);
    return { ...rest, button, menu: screen.getByRole('menu', { name: 'Your account' }) };
  }

  it('leaves when an item is chosen, which does what it says once', async () => {
    const { onSelect, button } = opened();
    const link = screen.getByRole('menuitem', { name: 'Groups' });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('#groups');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    await settle();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  // As a warning does that comes while the menu is going, or once it has let go.
  it.each([
    ['at once', queueMicrotask],
    ['a moment later', requestAnimationFrame],
  ])('leaves the focus where an item has moved it %s', async (_when, soon) => {
    render(<button type="button">Keep me signed in</button>);
    const elsewhere = screen.getByRole('button', { name: 'Keep me signed in' });
    opened(
      vi.fn(() => {
        soon(() => {
          elsewhere.focus();
        });
      }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    await settle();
    await settle();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
  });

  it('marks the page shown now', () => {
    shown({
      opened: 'by pointer',
      groups: [
        [
          { href: '#groups', label: 'Groups', icon: UsersThreeIcon },
          { href: '#you', label: 'You', icon: UserIcon, current: true },
        ],
      ],
    });
    const [groups, you] = screen.getAllByRole('menuitem');
    expect(you?.getAttribute('aria-current')).toBe('page');
    expect(groups?.hasAttribute('aria-current')).toBe(false);
    // Filled, as in the navigation.
    expect(you?.innerHTML).toBe(
      renderToStaticMarkup(
        <>
          <UserIcon size={20} weight="fill" aria-hidden />
          You
        </>,
      ),
    );
  });

  it('A11Y-N-001 is open from the start for the press that loaded it, a key’s on its first item', async () => {
    const byPointer = shown({ opened: 'by pointer' });
    await settle();
    expect(document.activeElement).toBe(screen.getByRole('menu'));
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(byPointer.button);
    cleanup();

    const byKey = shown({ opened: 'by key' });
    await settle();
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Groups' }));
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(document.activeElement).toBe(byKey.button);
    // From then on it's as any other: a click opens it, with the focus on the menu.
    fireEvent.click(byKey.button);
    await settle();
    expect(screen.getByRole('menu').contains(document.activeElement)).toBe(true);
  });

  it('is closed by the whole press beside it, not by its first half', async () => {
    const { menu } = opened();
    const beside = document.querySelector('.ui-menu__outside') ?? document.body;
    await settle();
    fireEvent.pointerDown(beside);
    await settle();
    expect(menu.dataset.state).toBe('open');
    fireEvent.click(beside);
    await settle();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.querySelector('.ui-menu__outside')).toBeNull();
  });

  it('is closed by its button, which a screen reader focuses before it presses it', async () => {
    const { button } = opened();
    await settle();
    act(() => {
      button.focus();
    });
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.click(button);
    await settle();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  /** The page is this far down now, and the browser says so. */
  function scrolledTo(top: number) {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(top);
    fireEvent.scroll(window);
  }

  it('stays when the browser only now tells of the scroll that brought its button back', async () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(40);
    opened();
    scrolledTo(40);
    await settle();
    expect(screen.getByRole('menu')).toBeTruthy();
    scrolledTo(41);
    await settle();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it.each([
    [
      'as the page scrolls',
      () => {
        scrolledTo(900);
      },
    ],
    ['as the student goes back', () => fireEvent.popState(window)],
  ])('leaves %s, and the page isn’t taken back to its button with the focus', async (_, leave) => {
    const { button } = opened();
    await settle();
    const focus = vi.spyOn(button, 'focus');
    leave();
    await settle();
    expect(screen.queryByRole('menu')).toBeNull();
    // The focus comes a moment after it has left.
    await settle();
    expect(document.activeElement).toBe(button);
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  });
});
