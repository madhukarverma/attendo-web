import type { Icon } from '@phosphor-icons/react';
import type { ChangeEvent, MouseEvent, ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The 9.6 components rendered to HTML (react-dom/server, no DOM library): classes, ARIA and
// structure. Their look, sizes and motion are checked in a browser by the story checks (e2e/).

const sonner = vi.hoisted(() => ({
  toast: Object.assign(
    vi.fn<(message: string, options: { action: ReactNode; duration: number }) => string>(
      () => 'this toast',
    ),
    { dismiss: vi.fn<(id: string) => void>() },
  ),
  toasterProps: [] as object[],
}));

vi.mock('sonner', () => ({
  toast: sonner.toast,
  Toaster: (props: object) => {
    sonner.toasterProps.push(props);
    return null;
  },
}));

// A fixed id, so components with useId can also be called as plain functions to reach their
// event handlers.
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useId: () => ':r0:',
}));

const { Avatar } = await import('./avatar');
const { Button } = await import('./button');
const { Card } = await import('./card');
const { Chip, StaticChip } = await import('./chip');
const { EmptyState } = await import('./empty-state');
const { ErrorNote } = await import('./error-note');
const { IconButton } = await import('./icon-button');
const { GoogleLogoIcon, WarningCircleIcon } = await import('./icons');
const { Mascot, mouthPath } = await import('./mascot');
const { Menu } = await import('./menu');
const { MotionRoot, useMotionRootMode } = await import('./motion-root');
const { MovingMascot } = await import('./moving-mascot');
const { Navigation } = await import('./navigation');
const { Nucleotide } = await import('./nucleotide');
const { ProgressBar } = await import('./progress-bar');
const { ProgressDots } = await import('./progress-dots');
const { SegmentedControl } = await import('./segmented-control');
const { SelectField } = await import('./select-field');
const { Sheet } = await import('./sheet');
const { Skeleton } = await import('./skeleton');
const { TextAreaField } = await import('./text-area-field');
const { TextField } = await import('./text-field');
const { Toaster, TOAST_DURATION_MS, showToast } = await import('./toast');
const { WeekGrid } = await import('./week-grid');

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);

type Press = (event: MouseEvent<HTMLButtonElement>) => void;

/** A Button called as a function (it has no hooks), to reach its click handler. */
const buttonElement = (props: Parameters<typeof Button>[0]) =>
  Button(props) as ReactElement<{ onClick?: Press }>;

/** Every element of a rendered tree, depth first (for reaching event handlers). */
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (node === null || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elements(child));
  const element = node as ReactElement<Record<string, unknown>>;
  return [element, ...elements(element.props.children as ReactNode)];
}

describe('Button and IconButton (9.6)', () => {
  it('is a primary 48 px button of type "button" by default', () => {
    const out = html(<Button>Save</Button>);
    expect(out).toContain('type="button"');
    expect(out).toContain('class="ui-button ui-button--primary"');
    expect(out).toContain('<span class="ui-button__label">Save</span>');
    expect(out).not.toContain('aria-busy');
  });

  it('hands its ref to the button element, for moving focus to it', () => {
    const ref = vi.fn();
    const tree = Button({ ref, children: 'Save' });
    expect(tree.type).toBe('button');
    expect((tree.props as { ref?: unknown }).ref).toBe(ref);
  });

  it('takes a variant, the small size, an icon and a submit type', () => {
    const out = html(
      <Button variant="danger" size="sm" type="submit" icon={<svg />}>
        Delete
      </Button>,
    );
    expect(out).toContain('type="submit"');
    expect(out).toContain('class="ui-button ui-button--danger ui-button--sm"');
    expect(out).toContain('<span class="ui-button__icon"><svg></svg></span>');
  });

  it('A11Y-N-001 loading keeps the label and focus, shows a spinner and blocks presses', () => {
    const out = html(<Button loading>Saving</Button>);
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain('aria-disabled="true"');
    expect(out).not.toContain('disabled=""');
    expect(out).toContain('<span class="ui-button__label">Saving</span>');
    expect(out).toContain(
      'class="ui-button__overlay"><span class="ui-spinner" aria-hidden="true">',
    );

    const onClick = vi.fn();
    const preventDefault = vi.fn();
    const event = { preventDefault } as unknown as MouseEvent<HTMLButtonElement>;
    buttonElement({ loading: true, onClick, children: 'Saving' }).props.onClick?.(event);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('loading with an icon swaps the icon for the spinner, without the overlay', () => {
    const out = html(
      <Button loading icon={<svg />}>
        Saving
      </Button>,
    );
    expect(out).toContain('<span class="ui-button__icon"><span class="ui-spinner"');
    expect(out).not.toContain('<svg');
    expect(out).not.toContain('ui-button__overlay');
  });

  it('passes presses through when not loading, and disabled when asked', () => {
    const onClick = vi.fn();
    expect(buttonElement({ onClick, children: 'Go' }).props.onClick).toBe(onClick);
    expect(html(<Button disabled>Go</Button>)).toContain('disabled=""');
  });

  it('A11Y-N-001 an icon button is named by its label, ghost by default', () => {
    const out = html(<IconButton label="Try again" icon={<svg />} className="extra" />);
    expect(out).toContain('aria-label="Try again"');
    expect(out).toContain('class="ui-button ui-icon-button ui-button--ghost extra"');
    expect(out).toContain('<span class="ui-button__icon" aria-hidden="true"><svg></svg></span>');
    expect(html(<IconButton label="Add" variant="primary" icon={<svg />} />)).toContain(
      'ui-button--primary',
    );
  });
});

describe('TextField (9.6, 9.12)', () => {
  it('A11Y-N-001 ties the label to the input', () => {
    const out = html(<TextField label="Email" type="email" />);
    expect(out).toContain('<label class="ui-field__label" for=":r0:">Email</label>');
    expect(out).toContain('id=":r0:"');
    expect(out).not.toContain('aria-describedby');
    expect(out).not.toContain('aria-invalid');
  });

  it('describes the input with its helper line', () => {
    const out = html(<TextField label="Password" helper="At least 10 characters." id="pw" />);
    expect(out).toContain('aria-describedby="pw-note"');
    expect(out).toContain('<p id="pw-note" class="ui-field__note">At least 10 characters.</p>');
  });

  it('A11Y-N-001 an error marks the input invalid and ends with its code', () => {
    const out = html(
      <TextField
        label="Email"
        helper="We send a link."
        error={{ message: 'Enter an email address.', code: 'AUTH-101' }}
      />,
    );
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('aria-describedby=":r0:-note"');
    expect(out).toContain('class="ui-field__note ui-field__note--error"');
    expect(out).toContain('Enter an email address. (AUTH-101)');
    expect(out).not.toContain('We send a link.');
    expect(out).toContain('class="ui-field__icon"');
  });

  it('9.6 an error without a code is its message alone', () => {
    const out = html(<TextField label="Target" error={{ message: 'From 1 to 100.' }} />);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('From 1 to 100.</p>');
  });

  it('A11Y-N-001 keeps a line the caller ties to the input after its own note', () => {
    const helped = html(
      <TextField label="Password" helper="At least 10." id="pw" aria-describedby="meter" />,
    );
    expect(helped).toContain('aria-describedby="pw-note meter"');
    const bare = html(<TextField label="Password" id="pw" aria-describedby="meter" />);
    expect(bare).toContain('aria-describedby="meter"');
  });
});

describe('SelectField (TT-F-001)', () => {
  it("A11Y-N-001 is the browser's own list of choices, tied to its label and error as TextField", () => {
    const out = html(
      <SelectField label="Subject" name="subject" error={{ message: 'Choose a subject.' }}>
        <option value="dsa">DSA</option>
      </SelectField>,
    );
    expect(out).toContain('<label class="ui-field__label" for=":r0:">Subject</label>');
    expect(out).toContain(
      '<select name="subject" id=":r0:" class="ui-field__input" aria-invalid="true" aria-describedby=":r0:-note"><option value="dsa">DSA</option></select>',
    );
    expect(out).toContain('Choose a subject.</p>');
  });
});

describe('TextAreaField (CAL-F-002)', () => {
  it('A11Y-N-001 is a text area of three lines, tied to its label and error as TextField', () => {
    const out = html(<TextAreaField label="Note" error={{ message: 'Keep it short.' }} />);
    expect(out).toContain('<label class="ui-field__label" for=":r0:">Note</label>');
    expect(out).toContain(
      '<textarea rows="3" id=":r0:" class="ui-field__input" aria-invalid="true" aria-describedby=":r0:-note"></textarea>',
    );
    expect(out).toContain('Keep it short.</p>');
  });
});

describe('WeekGrid (TT-F-001)', () => {
  it('TT-F-001 shows the first day on phones when the one it was on is no longer in the grid', () => {
    const days = ['Mon', 'Tue'].map((short) => ({ value: short, short, name: short, classes: [] }));
    const shown = (day: string) =>
      html(
        <WeekGrid
          days={days}
          day={day}
          onDay={vi.fn()}
          dayLabel="Day"
          noClasses="No classes"
          formatHour={String}
          onPress={vi.fn()}
        />,
      );
    expect(shown('Sat')).toBe(shown('Mon'));
    expect(shown('Sat')).toContain('value="Mon"');
    expect(shown('Tue')).not.toBe(shown('Mon'));
  });
});

describe('Card and Chip (9.6)', () => {
  it('is a div by default, any element on request, and interactive cards carry the class', () => {
    expect(html(<Card>Text</Card>)).toBe('<div class="ui-card">Text</div>');
    expect(html(<Card as="section" interactive aria-label="Today" />)).toBe(
      '<section aria-label="Today" class="ui-card ui-card--interactive"></section>',
    );
  });

  it('A11Y-N-001 a chip is a toggle that reports its state', () => {
    expect(html(<Chip>Lab</Chip>)).toBe(
      '<button type="button" aria-pressed="false" class="ui-chip ui-chip--pressable">Lab</button>',
    );
    expect(html(<Chip selected>Lab</Chip>)).toContain('aria-pressed="true"');
    expect(html(<Chip selected>Lab</Chip>)).toContain('ui-chip--selected');
    expect(html(<StaticChip>Lab</StaticChip>)).toBe('<span class="ui-chip">Lab</span>');
  });
});

describe('SegmentedControl (9.6)', () => {
  const segments = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'Match device' },
  ] as const;

  it('A11Y-N-001 is a named radio group with the choice checked and the pill placed', () => {
    const out = html(
      <SegmentedControl
        label="Theme"
        segments={segments}
        value="dark"
        onChange={() => undefined}
      />,
    );
    expect(out).toContain('role="radiogroup" aria-label="Theme"');
    expect(out).toContain('--ui-segments:3;--ui-segment-index:1');
    expect(out.match(/type="radio"/g)).toHaveLength(3);
    expect(out.match(/name=":r0:"/g)).toHaveLength(3);
    expect(out).toContain('checked="" value="dark"');
    expect(out).toContain('ui-segmented__segment ui-segmented__segment--on');
  });

  it('puts the pill on the first segment for an unknown value, and takes a form name', () => {
    const out = html(
      <SegmentedControl
        label="Theme"
        name="theme"
        segments={segments}
        value={'other' as 'light'}
        onChange={() => undefined}
      />,
    );
    expect(out).toContain('--ui-segment-index:0');
    expect(out).toContain('name="theme"');
    expect(out).not.toContain('aria-describedby');
  });

  it('A11Y-N-001 points to the text that explains the choice', () => {
    const out = html(
      <SegmentedControl
        label="Theme"
        describedBy="theme-hint"
        segments={segments}
        value="light"
        onChange={() => undefined}
      />,
    );
    expect(out).toContain('aria-label="Theme" aria-describedby="theme-hint"');
  });

  it('reports the segment chosen', () => {
    const onChange = vi.fn();
    const tree = SegmentedControl({ label: 'Theme', segments, value: 'light', onChange });
    const radios = elements(tree).filter((element) => element.props.type === 'radio');
    expect(radios).toHaveLength(3);
    (radios[2]?.props.onChange as (event: ChangeEvent<HTMLInputElement>) => void)(
      {} as ChangeEvent<HTMLInputElement>,
    );
    expect(onChange).toHaveBeenCalledWith('system');
  });
});

describe('ProgressBar (9.6)', () => {
  it('9.6 fills its share of the track in the colour it is given, with a marker at the target', () => {
    const out = html(<ProgressBar value={82.5} color="var(--subject-2)" target={75} />);
    expect(out).toContain('style="--ui-bar-color:var(--subject-2);--ui-bar-share:0.825"');
    expect(out).toContain('class="ui-bar__target" style="left:75%"');
  });

  it('9.6 stays inside the track, and has no marker without a target', () => {
    expect(html(<ProgressBar value={-3} color="red" />)).toContain('--ui-bar-share:0"');
    const over = html(<ProgressBar value={104} color="red" />);
    expect(over).toContain('--ui-bar-share:1"');
    expect(over).not.toContain('ui-bar__target');
  });

  it('A11Y-N-001 is an image named by its label, or hidden when the text beside it says it', () => {
    const named = html(<ProgressBar value={82} color="red" label="82%, target 75%" />);
    expect(named).toContain('role="img" aria-label="82%, target 75%"');
    expect(html(<ProgressBar value={82} color="red" />)).toContain('aria-hidden="true"');
  });
});

describe('Toast (9.6)', () => {
  it('A11Y-N-001 names its region with the label given, bottom centre, 5 seconds', () => {
    sonner.toasterProps.length = 0;
    expect(html(<Toaster label="Notifications" />)).toBe('');
    expect(sonner.toasterProps[0]).toMatchObject({
      containerAriaLabel: 'Notifications',
      className: 'ui-toaster',
      position: 'bottom-center',
      duration: TOAST_DURATION_MS,
      swipeDirections: [],
      toastOptions: { unstyled: true, classNames: { toast: 'ui-toast' } },
    });
    expect(TOAST_DURATION_MS).toBe(5_000);
  });

  /** Its buttons, which sonner is handed as one element, by what they do. */
  function presses(action: ReactNode) {
    const { type: Buttons, props } = action as ReactElement<object, (props: object) => ReactNode>;
    const buttons = elements(Buttons(props)).filter(({ type }) => type === 'button');
    return buttons.map((button) => button.props.onClick as () => void);
  }

  it('shows a message for 5 seconds, with an action when given', () => {
    const onClick = vi.fn();
    showToast('Marked present');
    showToast('Marked present', { action: { label: 'Undo', onClick } });
    const [plain, undoable] = sonner.toast.mock.calls;
    expect(plain).toMatchObject(['Marked present', { duration: TOAST_DURATION_MS }]);
    expect(html(plain?.[1].action)).toBe('');
    expect(undoable).toMatchObject(['Marked present', { duration: TOAST_DURATION_MS }]);
    expect(html(undoable?.[1].action)).toBe(
      '<button type="button" class="ui-toast__action">Undo</button>',
    );
    const [undo, ...others] = presses(undoable?.[1].action);
    expect(others).toEqual([]);
    undo?.();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(sonner.toast.dismiss).toHaveBeenCalledExactlyOnceWith('this toast');
  });

  it('A11Y-N-001 4.8 with a closing button, which has a name, it stays until it is pressed', () => {
    const onClick = vi.fn();
    showToast('A new version is ready', { action: { label: 'Reload', onClick }, close: 'Close' });
    const [, options] = sonner.toast.mock.lastCall ?? [];
    expect(options?.duration).toBe(Infinity);
    expect(html(options?.action)).toMatch(
      /Reload<\/button><button type="button" class="ui-toast__close" aria-label="Close"><svg/u,
    );
    sonner.toast.dismiss.mockClear();
    presses(options?.action)[1]?.();
    expect(sonner.toast.dismiss).toHaveBeenCalledExactlyOnceWith('this toast');
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('EmptyState and ErrorNote (9.6, 9.12)', () => {
  it('has an h3 title and one sentence, with optional art and action', () => {
    const plain = html(<EmptyState title="No subjects yet" text="Add your subjects." />);
    expect(plain).toContain('<h3 class="ui-empty__title">No subjects yet</h3>');
    expect(plain).toContain('<p class="ui-empty__text">Add your subjects.</p>');
    expect(plain).not.toContain('ui-empty__art');
    expect(plain).not.toContain('ui-empty__action');

    const full = html(
      <EmptyState
        title="No subjects yet"
        text="Add your subjects."
        headingLevel={2}
        illustration={<svg />}
        action={<button type="button">Add</button>}
      />,
    );
    expect(full).toContain('<h2 class="ui-empty__title">');
    expect(full).toContain('<div class="ui-empty__art"><svg></svg></div>');
    expect(full).toContain('<div class="ui-empty__action"><button');
  });

  it('ends the message with its code; announced, with a report link and a retry', () => {
    const quiet = html(<ErrorNote message="Something went wrong." code="SYS-500" />);
    expect(quiet).toContain('Something went wrong. (SYS-500)');
    expect(quiet).not.toContain('role="alert"');
    expect(quiet).not.toContain('ui-error-note__actions');

    const full = html(
      <ErrorNote
        message="Something went wrong."
        code="SYS-500"
        announce
        report={{ href: '/help/errors/SYS-500', label: 'Report this problem' }}
        action={<button type="button">Try again</button>}
      />,
    );
    expect(full).toContain('role="alert"');
    expect(full).toContain(
      '<a class="ui-error-note__report" href="/help/errors/SYS-500">Report this problem</a>',
    );
    expect(full).toContain('<button type="button">Try again</button>');
  });
});

describe('Icons (PERF-N-003)', () => {
  it('draws one bold path at Phosphor sizes, so a page ships one weight', () => {
    const warning = html(<WarningCircleIcon size={24} aria-hidden className="x" />);
    expect(warning).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="24" height="24" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true" class="x"><path d="M128,20A108[^"]+"><\/path><\/svg>$/u,
    );
    expect(html(<ErrorNote message="Down." code="SYS-500" />)).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"',
    );
    const google = html(<GoogleLogoIcon />);
    expect(google).toContain('width="1em" height="1em"');
    expect(google.match(/<path /gu)).toHaveLength(1);
  });
});

describe('Skeleton, ProgressDots and MotionRoot', () => {
  it('a skeleton block is sized as asked and hidden from screen readers', () => {
    expect(html(<Skeleton height="20px" />)).toBe(
      '<span class="ui-skeleton" style="width:100%;height:20px;border-radius:var(--corner-10)" aria-hidden="true"></span>',
    );
    expect(html(<Skeleton height="10px" width="40%" radius="var(--corner-full)" />)).toContain(
      'width:40%;height:10px;border-radius:var(--corner-full)',
    );
  });

  it('A11Y-N-001 the step dots are one image named by their label', () => {
    const out = html(<ProgressDots count={4} current={2} label="Step 2 of 4" />);
    expect(out).toContain('role="img" aria-label="Step 2 of 4"');
    expect(out.match(/ui-dots__dot--done/g)).toHaveLength(1);
    expect(out.match(/ui-dots__dot--current/g)).toHaveLength(1);
    expect(out.match(/ui-dots__dot--todo/g)).toHaveLength(2);
  });

  it('SET-F-030 MotionRoot sets the mode and its variables', () => {
    const apple = html(<MotionRoot mode="apple">x</MotionRoot>);
    expect(apple).toContain('data-motion="apple"');
    expect(apple).toContain('--motion-enter-duration:200ms');
    expect(apple).toContain('--motion-idle:running');
    const none = html(<MotionRoot mode="none">x</MotionRoot>);
    expect(none).toContain('--motion-enter-duration:0ms');
    expect(none).toContain('--motion-idle:paused');
  });

  it('SET-F-030 it tells its mode to gestures and to panels outside its element', () => {
    const Mode = () => useMotionRootMode();
    expect(html(<Mode />)).toBe('none');
    expect(html(<MotionRoot mode="apple">{<Mode />}</MotionRoot>)).toMatch(/>apple<\/div>$/u);
  });
});

describe('Menu and Sheet (9.6), closed', () => {
  it('A11Y-N-001 a menu is its button, which says that it opens one', () => {
    const out = html(
      <Menu
        trigger={<IconButton label="Your account" icon={<svg />} />}
        groups={[
          [{ label: 'Sign out', icon: GoogleLogoIcon as unknown as Icon, onSelect: vi.fn() }],
        ]}
      />,
    );
    expect(out).toContain('aria-label="Your account"');
    expect(out).toContain('aria-haspopup="menu" aria-expanded="false"');
    expect(out).not.toContain('Sign out');
  });

  it('a sheet is nothing on the page', () => {
    const sheet = (
      <Sheet
        open={false}
        onClose={vi.fn()}
        title="Add subject"
        closeLabel="Close"
        opener={{ current: null }}
      >
        <p>Its fields</p>
      </Sheet>
    );
    expect(html(sheet)).toBe('');
  });
});

describe('Avatar (8.3)', () => {
  it('A11Y-N-001 is a picture of the letter in it: what it belongs to has the name', () => {
    expect(html(<Avatar>A</Avatar>)).toBe('<span class="ui-avatar" aria-hidden="true">A</span>');
  });
});

describe('Navigation (9.6)', () => {
  const FakeIcon = (({ weight }: { weight: string }) => (
    <svg data-weight={weight} />
  )) as unknown as Icon;
  const primary = [
    { href: '/', label: 'Home', icon: FakeIcon, exact: true },
    { href: '/classes', label: 'Classes', icon: FakeIcon },
  ];

  it('A11Y-N-001 marks the current page, filled; Home only on its own path', () => {
    const out = html(<Navigation label="Main" primary={primary} pathname="/classes/dsa" />);
    expect(out).toContain('<nav aria-label="Main" class="ui-nav">');
    expect(out).toContain(
      '<a href="/classes" class="ui-nav__item ui-nav__item--current" aria-current="page"><span class="ui-nav__icon"><svg data-weight="fill">',
    );
    expect(out).toContain(
      '<a href="/" class="ui-nav__item"><span class="ui-nav__icon"><svg data-weight="bold">',
    );
    expect(out).not.toContain('ui-nav__list--more');
  });

  it('PERF-N-004 has room in every link for the sign that its page is on its way', () => {
    const out = html(
      <Navigation label="Main" primary={primary} pathname="/" mark={<i>coming</i>} />,
    );
    expect(out).toContain('<svg data-weight="bold"></svg><i>coming</i></span>');
    expect(out.match(/coming/g)).toHaveLength(2);
  });

  it('adds the secondary list, and uses the app link component', () => {
    const AppLink = ({ href, children }: { href: string; children: ReactNode }) => (
      <a href={href} data-app-link="">
        {children}
      </a>
    );
    const out = html(
      <Navigation
        label="Main"
        primary={primary}
        secondary={[{ href: '/settings', label: 'Settings', icon: FakeIcon }]}
        pathname="/"
        link={AppLink}
      />,
    );
    expect(out).toContain('class="ui-nav__list ui-nav__list--more"');
    expect(out.match(/data-app-link/g)).toHaveLength(3);
  });
});

describe('Mascot (9.7)', () => {
  it('9.7 draws each kind with its body, a 120 by 120 view box and the outline classes', () => {
    expect(html(<Mascot kind="pentose" />)).toContain('<polygon class="ui-mascot__body"');
    const phosphate = html(<Mascot kind="phosphate" />);
    expect(phosphate).toContain('<circle class="ui-mascot__body" cx="60" cy="52" r="36"');
    expect(phosphate).toContain('class="ui-mascot__leg"');
    const base = html(<Mascot kind="base" size={64} />);
    expect(base).toContain('width="76" height="57" rx="12"');
    expect(base).toContain('viewBox="0 0 120 120" width="64" height="64"');
    expect(base).toContain('class="ui-mascot ui-mascot--base"');
  });

  it('9.7 is hidden from screen readers unless it has a label', () => {
    expect(html(<Mascot kind="pentose" />)).toContain('aria-hidden="true"');
    const named = html(<Mascot kind="pentose" label="A happy pentagon" />);
    expect(named).toContain('role="img" aria-label="A happy pentagon"');
    expect(named).not.toContain('aria-hidden');
  });

  it('9.7 the mouth smiles, stays straight or frowns', () => {
    expect(mouthPath('happy', 60, 60)).toBe('M50 70Q60 79 70 70');
    expect(mouthPath('neutral', 60, 60)).toBe('M51 73H69');
    expect(mouthPath('sad', 60, 60)).toBe('M50 76Q60 69 70 76');
    expect(html(<Mascot kind="phosphate" mood="sad" />)).toContain(mouthPath('sad', 60, 52));
  });

  it('9.7 only the shape and its face move: the shadow stays on the ground', () => {
    const out = html(<Mascot kind="base" />);
    expect(out).toMatch(/ui-mascot__shadow.*<g class="ui-mascot__figure">.*ui-mascot__body/);
  });

  it('9.7 the moving one has the loop of its mood and waits until it is on screen', () => {
    const out = html(<MovingMascot kind="phosphate" mood="sad" size={96} className="extra" />);
    expect(out).toContain('<span class="ui-mascot-stage extra" data-loop="sad">');
    expect(out).toContain('width="96" height="96"');
    expect(out).toContain(mouthPath('sad', 60, 52));
    expect(html(<MovingMascot kind="pentose" />)).toContain('data-loop="happy"');
  });

  it("9.7 the onboarding finish joins the three shapes in a nucleotide's order", () => {
    const out = html(<Nucleotide size={60} label="All joined" />);
    expect(out).toContain('class="ui-nucleotide" style="--ui-part-size:60px" role="img"');
    expect(out).toMatch(/ui-mascot--phosphate.*ui-mascot--pentose.*ui-mascot--base/);
    expect(html(<Nucleotide />)).toContain('style="--ui-part-size:120px" aria-hidden="true"');
  });
});
