'use client';
import { useSearchParams } from 'next/navigation';
import { startTransition, useOptimistic } from 'react';

/**
 * A choice on a screen that is kept in the address, such as `?date=`: it is there after a reload,
 * and changing it asks the server for nothing, so it works offline too. Null without one.
 */
export function useAddressParam(name: string): [string | null, (value: string | null) => void] {
  // Next.js follows the address in a transition, which a busy phone may show later than a tap
  // should take (PERF-N-004), so the choice shows at once and the address catches up.
  const [value, show] = useOptimistic(useSearchParams().get(name));
  return [
    value,
    (next) => {
      startTransition(() => {
        show(next);
        const address = new URL(window.location.href);
        if (next === null) address.searchParams.delete(name);
        else address.searchParams.set(name, next);
        window.history.replaceState(null, '', address);
      });
    },
  ];
}
