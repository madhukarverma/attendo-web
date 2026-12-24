// Saves on this device, told to whatever runs sync for the page (sync-provider.tsx), so no screen
// has to ask for a push itself (spec 4.4.4). A module of its own, without the device database:
// the shell listens from its first load.

const listeners = new Set<() => void>();

/** A write on this page has reached the device database (device-write.ts). */
export function deviceChanged(): void {
  for (const listener of listeners) listener();
}

/** Calls `listener` after each write, until the returned stop. */
export function onDeviceChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
