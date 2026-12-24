/**
 * Loads what follows the device's data, a chunk of its own, and starts it. The returned stop works
 * at any time: before the chunk has arrived, nothing starts.
 */
export function followLazily(
  load: () => Promise<() => () => void>,
  onError: (error: unknown) => void,
): () => void {
  let stop: (() => void) | null = null;
  let stopped = false;
  load()
    .then((start) => {
      if (!stopped) stop = start();
    })
    .catch(onError);
  return () => {
    stopped = true;
    stop?.();
  };
}
