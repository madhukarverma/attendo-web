// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeviceReader } from './use-device-data';

// Spec 4.4.4: a screen shows what the device has, and follows it: loading, then the data, then
// each change; a read that fails says so.

const device = vi.hoisted(() => ({ userId: 'user-1', generation: 0 }));
vi.mock('./sync-provider', () => ({ useDeviceSync: () => device }));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../sentry/report', () => sentry);

const { useDeviceData } = await import('./use-device-data');

interface Following {
  key: string;
  tell: (value: string) => void;
  fail: (error: unknown) => void;
  stop: ReturnType<typeof vi.fn>;
}
let following: Following[] = [];
const read: DeviceReader<string> = (_userId, key, listener, onError) => {
  const stop = vi.fn();
  following.push({ key, tell: listener, fail: onError, stop });
  return stop;
};
const load = vi.fn(() => Promise.resolve(read));

function Probe({ of: key, known }: { of: string | null; known?: (key: string) => string | null }) {
  const data = useDeviceData(load, key, known);
  return (
    <>
      <p>{data.state === 'ready' ? data.value : data.state}</p>
      {data.state === 'failed' && <button onClick={data.retry}>Try again</button>}
    </>
  );
}

const shown = () => screen.getByRole('paragraph').textContent;

/** The reader that follows now, once its chunk has loaded. */
async function current(key: string): Promise<Following> {
  await act(() => Promise.resolve());
  const last = following.at(-1);
  if (last?.key !== key) throw new Error(`Nothing follows ${key}.`);
  return last;
}

beforeEach(() => {
  following = [];
  device.userId = 'user-1';
  device.generation = 0;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('4.4.4 what a screen shows of the data on this device', () => {
  it('is loading until the device answers, then follows each change, until the screen goes', async () => {
    const { unmount } = render(<Probe of="term-1" />);
    expect(shown()).toBe('loading');
    const reader = await current('term-1');
    act(() => {
      reader.tell('7 subjects');
    });
    expect(shown()).toBe('7 subjects');
    act(() => {
      reader.tell('8 subjects');
    });
    expect(shown()).toBe('8 subjects');
    unmount();
    expect(reader.stop).toHaveBeenCalledTimes(1);
  });

  it('PERF-N-005 is read once for all who show the same: who comes later has it at once', async () => {
    const both = (later: boolean) => (
      <>
        <Probe of="term-1" />
        {later && <Probe of="term-1" />}
      </>
    );
    const all = () => screen.getAllByRole('paragraph').map(({ textContent }) => textContent);
    const { rerender, unmount } = render(both(false));
    const reader = await current('term-1');
    act(() => {
      reader.tell('7 subjects');
    });
    rerender(both(true));
    expect(all()).toEqual(['7 subjects', '7 subjects']);
    act(() => {
      reader.tell('8 subjects');
    });
    expect(all()).toEqual(['8 subjects', '8 subjects']);
    rerender(both(false));
    expect(reader.stop).not.toHaveBeenCalled();
    unmount();
    expect(reader.stop).toHaveBeenCalledTimes(1);
    expect(following).toHaveLength(1);
  });

  it('shows what is known already until the first answer: not after a failure, nor for another key', async () => {
    const known = (key: string) => `known of ${key}`;
    const { rerender } = render(<Probe of="term-1" known={known} />);
    expect(shown()).toBe('known of term-1');
    const reader = await current('term-1');
    act(() => {
      reader.fail(new Error('InvalidStateError'));
    });
    expect(shown()).toBe('failed');
    fireEvent.click(screen.getByRole('button'));
    expect(shown()).toBe('loading');
    rerender(<Probe of="term-2" known={known} />);
    expect(shown()).toBe('loading');
    cleanup();
    render(<Probe of="term-3" known={() => null} />);
    expect(shown()).toBe('loading');
    cleanup();
    render(<Probe of={null} known={known} />);
    expect(shown()).toBe('loading');
  });

  it('asks for nothing without a key', async () => {
    render(<Probe of={null} />);
    await act(() => Promise.resolve());
    expect(shown()).toBe('loading');
    expect(load).not.toHaveBeenCalled();
  });

  it("another key shows loading, never the old one's data, which can't arrive late either", async () => {
    const { rerender } = render(<Probe of="term-1" />);
    const first = await current('term-1');
    act(() => {
      first.tell('7 subjects');
    });
    rerender(<Probe of="term-2" />);
    expect(shown()).toBe('loading');
    expect(first.stop).toHaveBeenCalledTimes(1);
    const second = await current('term-2');
    act(() => {
      second.tell('none');
    });
    expect(shown()).toBe('none');
    act(() => {
      first.tell('late');
    });
    expect(shown()).toBe('none');
  });

  it('opens the device again after a sign-out that failed, showing what it has meanwhile', async () => {
    const { rerender } = render(<Probe of="term-1" />);
    const first = await current('term-1');
    act(() => {
      first.tell('7 subjects');
    });
    device.generation = 1;
    rerender(<Probe of="term-1" />);
    expect(first.stop).toHaveBeenCalledTimes(1);
    expect(shown()).toBe('7 subjects');
    await current('term-1');
    expect(following).toHaveLength(2);
  });

  it('SYS-900 a store that does not load, and a read that fails, say so and are reported', async () => {
    const failure = new Error('chunk failed');
    load.mockRejectedValueOnce(failure);
    render(<Probe of="term-1" />);
    await act(() => Promise.resolve());
    expect(shown()).toBe('failed');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
    cleanup();

    render(<Probe of="term-2" />);
    const reader = await current('term-2');
    const unread = new Error('read failed');
    act(() => {
      reader.fail(unread);
    });
    expect(shown()).toBe('failed');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(unread, 'SYS-900');
    });
  });

  it('9.12 "Try again" loads the store and reads again', async () => {
    load.mockRejectedValueOnce(new Error('chunk failed'));
    render(<Probe of="term-1" />);
    await act(() => Promise.resolve());
    expect(shown()).toBe('failed');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(shown()).toBe('loading');
    const reader = await current('term-1');
    act(() => {
      reader.fail(new Error('read failed'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reader.stop).toHaveBeenCalledTimes(1);
    const again = await current('term-1');
    expect(following).toHaveLength(2);
    act(() => {
      again.tell('7 subjects');
    });
    expect(shown()).toBe('7 subjects');
  });

  it('9.12 one "Try again" reads all again that the page couldn’t read', async () => {
    render(
      <>
        <Probe of="term-1" />
        <Probe of="term-2" />
        <Probe of="term-3" />
      </>,
    );
    await act(() => Promise.resolve());
    const [first, second, third] = following;
    act(() => {
      first?.fail(new Error('read failed'));
      second?.fail(new Error('read failed'));
      third?.tell('7 subjects');
    });
    const all = () => screen.getAllByRole('paragraph').map(({ textContent }) => textContent);
    expect(all()).toEqual(['failed', 'failed', '7 subjects']);
    fireEvent.click(screen.getAllByRole('button')[0] ?? document.body);
    expect(all()).toEqual(['loading', 'loading', '7 subjects']);
    await act(() => Promise.resolve());
    expect(following.map(({ key }) => key)).toEqual([
      'term-1',
      'term-2',
      'term-3',
      'term-1',
      'term-2',
    ]);
  });

  it('9.12 a failure goes with its page: the next one starts anew, and an old "Try again" starts nothing', async () => {
    const { rerender } = render(<Probe key="Home" of="term-1" />);
    const first = await current('term-1');
    act(() => {
      first.fail(new Error('read failed'));
    });
    rerender(<Probe key="Classes" of="term-1" />);
    expect(shown()).toBe('loading');
    const second = await current('term-1');
    act(() => {
      second.fail(new Error('read failed'));
    });
    // After a sign-out that failed it still shows, until the device has answered again.
    device.generation = 1;
    rerender(<Probe key="Classes" of="term-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await current('term-1');
    expect(following).toHaveLength(3);
  });

  it('a screen that goes while its store loads never starts it', async () => {
    render(
      <StrictMode>
        <Probe of="term-1" />
      </StrictMode>,
    );
    // Strict Mode mounts twice: the first mount's reader never starts.
    await current('term-1');
    expect(load).toHaveBeenCalledTimes(2);
    expect(following).toHaveLength(1);
  });
});
