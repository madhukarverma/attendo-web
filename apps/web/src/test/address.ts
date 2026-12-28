// Stands in for `next/navigation` in component tests, where no App Router is mounted: the path and
// the parameters of jsdom's own address, which follow `replaceState` as Next.js makes them.
//   vi.mock('next/navigation', () => import('../../../test/address'));
import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (...change) => {
  replaceState(...change);
  for (const listener of listeners) listener();
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSearchParams(): URLSearchParams {
  const search = () => window.location.search;
  return new URLSearchParams(useSyncExternalStore(subscribe, search, search));
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}
