import type { Loaded } from '../loading';
import { reportLazily } from '../sentry/report-lazily';
import { followLazily } from './follow-lazily';

// The parts of a page that show the same data of this device follow it together (spec 4.4.4): the
// first one starts its reader, the last one to go stops it, and one that joins later has at once
// what the others have. Each reader opens the device database, which a slow phone feels
// (PERF-N-005).

/** A store's reader: tells `listener` what `key` names, now and after each change, until its stop. */
export type DeviceReader<T> = (
  userId: string,
  key: string,
  listener: (value: T) => void,
  onError: (error: unknown) => void,
) => () => void;

export type LoadReader<T> = () => Promise<DeviceReader<T>>;

type Listener<T> = (data: Loaded<T>) => void;

interface Follower<T> {
  /** What the device said last. */
  data: Loaded<T>;
  listeners: Set<Listener<T>>;
  stop: () => void;
}

/** What to follow: `key` of this student's; `generation` counts the times the page began anew. */
export interface Followed {
  userId: string;
  generation: number;
  key: string;
}

const LOADING: Loaded<never> = { state: 'loading' };

/** By what loads the reader, then by what it reads. */
const followers = new WeakMap<LoadReader<unknown>, Map<string, Follower<unknown>>>();

function followersOf<T>(load: LoadReader<T>): Map<string, Follower<T>> {
  let all = followers.get(load);
  if (all === undefined) {
    all = new Map();
    followers.set(load, all);
  }
  // `load` is the key, so what is under it is of its type.
  return all as Map<string, Follower<T>>;
}

const nameOf = ({ userId, generation, key }: Followed) => `${userId} ${String(generation)} ${key}`;

function start<T>(load: LoadReader<T>, { userId, key }: Followed): Follower<T> {
  const follower: Follower<T> = { data: LOADING, listeners: new Set(), stop: () => undefined };
  const tell = (data: Loaded<T>) => {
    follower.data = data;
    for (const listener of follower.listeners) listener(data);
  };
  const read = () => {
    let live = true;
    const fail = (error: unknown) => {
      if (!live) return;
      reportLazily(error);
      tell({
        state: 'failed',
        retry() {
          follower.stop();
          tell(LOADING);
          read();
        },
      });
    };
    const stop = followLazily(async () => {
      const reader = await load();
      return () =>
        reader(
          userId,
          key,
          (value) => {
            if (live) tell({ state: 'ready', value });
          },
          fail,
        );
    }, fail);
    follower.stop = () => {
      live = false;
      stop();
    };
  };
  read();
  return follower;
}

/** What the page has of it already: loading, unless something else on it follows the same. */
export function followedSoFar<T>(load: LoadReader<T>, what: Followed): Loaded<T> {
  return followersOf(load).get(nameOf(what))?.data ?? LOADING;
}

/**
 * Follows it with the others: `listener` hears what there is of it already, and each change, until
 * the returned stop.
 */
export function followTogether<T>(
  load: LoadReader<T>,
  what: Followed,
  listener: Listener<T>,
): () => void {
  const all = followersOf(load);
  const name = nameOf(what);
  const follower = all.get(name) ?? start(load, what);
  all.set(name, follower);
  follower.listeners.add(listener);
  if (follower.data.state !== 'loading') listener(follower.data);
  return () => {
    follower.listeners.delete(listener);
    if (follower.listeners.size > 0) return;
    all.delete(name);
    follower.stop();
  };
}
