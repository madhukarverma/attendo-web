'use client';
import { Button } from '@attendo/ui/components/button';
import { useEffect } from 'react';
import { onLinkPress } from '../../../lib/on-link-press';

function loadAgain() {
  window.location.reload();
}

/**
 * How long a connection that has just come back gets before it is used: the first request often
 * comes too early.
 */
const SETTLES_MS = 1000;

/**
 * Loads the page that the offline page stands in for: on a press, once the device is online again,
 * and when the student comes back to it, from the hostel network's sign-in page, say.
 */
export function TryAgain({ label }: { label: string }) {
  useEffect(() => {
    let timer = 0;
    const not = () => {
      window.clearTimeout(timer);
    };
    const soon = () => {
      not();
      timer = window.setTimeout(loadAgain, SETTLES_MS);
    };
    const whenSeen = () => {
      if (document.visibilityState === 'visible') soon();
    };
    window.addEventListener('online', soon);
    document.addEventListener('visibilitychange', whenSeen);
    // The page that they have chosen instead may take longer than that to come.
    const unfollow = onLinkPress(not);
    return () => {
      not();
      unfollow();
      window.removeEventListener('online', soon);
      document.removeEventListener('visibilitychange', whenSeen);
    };
  }, []);
  return <Button onClick={loadAgain}>{label}</Button>;
}
