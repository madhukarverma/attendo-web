// PERF-N-016: attendance summaries are memoised, keyed by the data version, so a screen with
// many subjects recomputes only the subjects whose marks changed.

export interface VersionedMemo<K, V> {
  /** Returns the cached value when `version` matches; otherwise computes and stores it. */
  get(key: K, version: string | number, compute: () => V): V;
  /** Drops one key, or everything (sign-out, 4.4.9). */
  clear(key?: K): void;
}

export function createVersionedMemo<K, V>(): VersionedMemo<K, V> {
  const entries = new Map<K, { version: string | number; value: V }>();
  return {
    get(key, version, compute) {
      const hit = entries.get(key);
      if (hit?.version === version) return hit.value;
      const value = compute();
      entries.set(key, { version, value });
      return value;
    },
    clear(key) {
      if (key === undefined) entries.clear();
      else entries.delete(key);
    },
  };
}
