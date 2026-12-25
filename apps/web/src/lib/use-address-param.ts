'use client';
import { useSearchParams } from 'next/navigation';
import { startTransition, useEffect, useState } from 'react';

// Safari throws once an address has changed 100 times in 10 seconds, and Next.js changes it twice
// for each one: an arrow key held on the strip of days gets there in 2 seconds.
const WRITE_AFTER_MS = 300;

/**
 * A choice on a screen that is kept in the address, such as `?date=`: it is there after a reload,
 * and changing it asks the server for nothing, so it works offline too. Null without one. It shows
 * at once (PERF-N-004); the address has it when the student has stopped choosing.
 */
export function useAddressParam(name: string): [string | null, (value: string | null) => void] {
  const inAddress = useSearchParams().get(name);
  const [known, setKnown] = useState(inAddress);
  const [chosen, setChosen] = useState<{ value: string | null } | null>(null);
  if (known !== inAddress) {
    // Not by a choice here, but by a link or the Back button.
    setKnown(inAddress);
    setChosen(null);
  }
  useEffect(() => {
    if (chosen === null) return;
    const write = () => {
      stop();
      const address = new URL(window.location.href);
      if (chosen.value === null) address.searchParams.delete(name);
      else address.searchParams.set(name, chosen.value);
      // With Next.js's own transition, so that the screen goes from the choice to the address at once.
      startTransition(() => {
        window.history.replaceState(null, '', address);
        setKnown(chosen.value);
        setChosen(null);
      });
    };
    const writing = setTimeout(write, WRITE_AFTER_MS);
    // Next.js drops a page that is on its way when the address changes meanwhile, so a pressed link
    // comes after it.
    const atLink = ({ target }: MouseEvent) => {
      if (target instanceof Element && target.closest('a')) write();
    };
    window.addEventListener('click', atLink, true);
    const stop = () => {
      clearTimeout(writing);
      window.removeEventListener('click', atLink, true);
    };
    return stop;
  }, [chosen, name]);
  return [
    chosen === null ? inAddress : chosen.value,
    (value) => {
      setChosen({ value });
    },
  ];
}
