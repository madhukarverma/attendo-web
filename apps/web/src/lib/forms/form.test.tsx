// @vitest-environment jsdom
import { act, cleanup } from '@testing-library/react';
import { Activity, useLayoutEffect, useState, type ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Form } from './form';

// What a student types, ticks and presses while the page shows but its scripts haven't loaded:
// each test takes the server's HTML, uses it as the browser would, and only then lets React in.
// The real pages do the same, with their scripts held back, in e2e/auth.spec.ts.

let root: Root | undefined;

/** The server's HTML on the page, with React's inline script run as a browser runs it. */
function serve(element: ReactElement): HTMLElement {
  const box = document.createElement('div');
  box.innerHTML = renderToString(element);
  document.body.append(box);
  for (const inert of box.querySelectorAll('script')) {
    const script = document.createElement('script');
    script.textContent = inert.textContent;
    inert.replaceWith(script);
  }
  return box;
}

/** The page's scripts have arrived: React takes the HTML over. */
async function start(box: HTMLElement, element: ReactElement): Promise<void> {
  await act(async () => {
    root = hydrateRoot(box, element);
    // Lets a press that React held go through too.
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function field(box: HTMLElement, name: string, value?: string): HTMLInputElement {
  const which = value === undefined ? '' : `[value="${value}"]`;
  const input = box.querySelector<HTMLInputElement>(`input[name="${name}"]${which}`);
  if (input === null) throw new Error(`no field ${name}`);
  return input;
}

interface Draft {
  name: string;
  email: string;
  terms: boolean;
  age: boolean;
  college: string;
}

const EMPTY: Draft = { name: '', email: '', terms: false, age: false, college: 'nitt' };

function Sample({
  first = EMPTY,
  onSend = () => undefined,
  onEdit = () => undefined,
}: {
  first?: Draft;
  onSend?: (draft: Draft) => void;
  onEdit?: () => void;
}) {
  const [draft, setDraft] = useState(first);
  // Like the subject form, each change starts from the draft of the last render.
  function edit(change: Partial<Draft>) {
    onEdit();
    setDraft({ ...draft, ...change });
  }
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        onSend(draft);
      }}
    >
      {(['name', 'email'] as const).map((name) => (
        <input
          key={name}
          name={name}
          value={draft[name]}
          onChange={(event) => {
            edit({ [name]: event.target.value });
          }}
        />
      ))}
      {(['terms', 'age'] as const).map((name) => (
        <input
          key={name}
          type="checkbox"
          name={name}
          checked={draft[name]}
          onChange={(event) => {
            edit({ [name]: event.target.checked });
          }}
        />
      ))}
      {['nitt', 'other'].map((college) => (
        <input
          key={college}
          type="radio"
          name="college"
          value={college}
          checked={draft.college === college}
          onChange={() => {
            edit({ college });
          }}
        />
      ))}
      <button type="submit">Send</button>
      <output>{JSON.stringify(draft)}</output>
    </Form>
  );
}

/** Presses the button once React has the form, before it replays the press it held. */
function PressAgain() {
  useLayoutEffect(() => {
    queueMicrotask(() => document.querySelector('button')?.click());
  }, []);
  return null;
}

function held(box: HTMLElement): Draft {
  return JSON.parse(box.querySelector('output')?.textContent ?? '') as Draft;
}

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  cleanup();
  document.body.replaceChildren();
});

describe('AUTH-F-001 a form used before its scripts load', () => {
  it('AUTH-F-001 keeps the text, the ticks and the choice', async () => {
    const box = serve(<Sample />);
    field(box, 'name').value = 'Asha Rao';
    field(box, 'email').value = 'asha@example.com';
    field(box, 'terms').click();
    field(box, 'college', 'other').click();
    await start(box, <Sample />);
    expect(held(box)).toEqual({
      name: 'Asha Rao',
      email: 'asha@example.com',
      terms: true,
      age: false,
      college: 'other',
    });
    // The fields show the same as the form holds.
    expect(field(box, 'name').value).toBe('Asha Rao');
    expect(field(box, 'terms').checked).toBe(true);
    expect(field(box, 'age').checked).toBe(false);
    expect(field(box, 'college', 'other').checked).toBe(true);
  });

  it('AUTH-F-001 hears of a field emptied and a box unticked', async () => {
    const filled = { ...EMPTY, name: 'Asha', terms: true };
    const box = serve(<Sample first={filled} />);
    field(box, 'name').value = '';
    field(box, 'terms').click();
    await start(box, <Sample first={filled} />);
    expect(held(box)).toEqual(EMPTY);
  });

  it('AUTH-F-001 leaves untouched fields alone', async () => {
    const onEdit = vi.fn();
    const box = serve(<Sample />);
    await start(box, <Sample onEdit={onEdit} />);
    expect(onEdit).not.toHaveBeenCalled();
    expect(held(box)).toEqual(EMPTY);
  });

  it('AUTH-F-001 looks once, not again when the page is hidden and shown', async () => {
    const onEdit = vi.fn();
    const page = (mode: 'hidden' | 'visible') => (
      <Activity mode={mode}>
        <Sample onEdit={onEdit} />
      </Activity>
    );
    const box = serve(page('visible'));
    await start(box, page('visible'));
    act(() => {
      field(box, 'terms').click();
    });
    expect(onEdit).toHaveBeenCalledTimes(1);
    for (const mode of ['hidden', 'visible'] as const) {
      await act(async () => {
        root?.render(page(mode));
        await Promise.resolve();
      });
    }
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('SEC-S-024 holds an early press, then sends the form once with what was typed', async () => {
    const onSend = vi.fn();
    const box = serve(<Sample />);
    const form = box.querySelector('form');
    // The browser never sends the form by itself, so nothing typed can reach the address.
    const sent = vi.fn((event: Event) => {
      expect(event.defaultPrevented).toBe(true);
    });
    window.addEventListener('submit', sent);
    field(box, 'email').value = 'asha@example.com';
    field(box, 'terms').click();
    box.querySelector('button')?.click();
    box.querySelector('button')?.click();
    expect(sent).toHaveBeenCalledTimes(2);
    await start(box, <Sample onSend={onSend} />);
    window.removeEventListener('submit', sent);
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith({ ...EMPTY, email: 'asha@example.com', terms: true });
    // React resets a form after its action; the student still sees what they typed and ticked.
    expect(field(box, 'email').value).toBe('asha@example.com');
    expect(field(box, 'terms').checked).toBe(true);
    expect(form?.isConnected).toBe(true);
  });

  it('SEC-S-024 sends it once when a second press comes as React takes over', async () => {
    const onSend = vi.fn();
    const page = (
      <>
        <Sample onSend={onSend} />
        <PressAgain />
      </>
    );
    const box = serve(page);
    field(box, 'email').value = 'asha@example.com';
    box.querySelector('button')?.click();
    await start(box, page);
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith({ ...EMPTY, email: 'asha@example.com' });
  });
});
