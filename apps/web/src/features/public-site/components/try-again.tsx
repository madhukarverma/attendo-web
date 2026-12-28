'use client';
import { Button } from '@attendo/ui/components/button';
import { useEffect } from 'react';

function loadAgain() {
  window.location.reload();
}

/**
 * How long a connection that has just come back gets before it is used: the first request often
 * comes too early, and a page that the student pressed a link to in that moment comes first.
 */
const SETTLES_MS = 1000;

/**
 * Loads the page that the offline page stands in for: on a press, once the device is online again,
 * and when the student comes back to it, from the hostel network's sign-in page, say.
 */
export function TryAgain({ label }: { label: string }) {
  useEffect(() => {
    let timer = 0;
    const soon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(loadAgain, SETTLES_MS);
    };
    const whenSeen = () => {
      if (document.visibilityState === 'visible') soon();
    };
    window.addEventListener('online', soon);
    document.addEventListener('visibilitychange', whenSeen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', soon);
      document.removeEventListener('visibilitychange', whenSeen);
    };
  }, []);
  return <Button onClick={loadAgain}>{label}</Button>;
}
