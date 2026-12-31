// A text that this device keeps in localStorage, where the pre-paint script finds it (SET-F-010):
// the student's theme and motion, and which cards Home has. Every write tells this tab's listeners;
// other tabs hear the `storage` event.

export interface StoredCopy {
  /** The text, '' when there is none: for useSyncExternalStore. */
  read: () => string;
  /** Null takes it away. */
  write: (text: string | null) => void;
  subscribe: (onChange: () => void) => () => void;
  /** Tells this tab's listeners, when something beside the text has changed. */
  tell: () => void;
}

export function storedCopy(key: string): StoredCopy {
  const listeners = new Set<() => void>();
  /** What storage wouldn't take (it is off in some private windows): in force until a reload. */
  let refused: string | null = null;
  function tell() {
    for (const listener of listeners) listener();
  }
  return {
    tell,
    read() {
      if (refused !== null) return refused;
      try {
        return window.localStorage.getItem(key) ?? '';
      } catch {
        return '';
      }
    },
    write(text) {
      refused = null;
      try {
        if (text === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, text);
      } catch {
        refused = text;
      }
      tell();
    },
    subscribe(onChange) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) onChange();
      };
      listeners.add(onChange);
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(onChange);
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}
