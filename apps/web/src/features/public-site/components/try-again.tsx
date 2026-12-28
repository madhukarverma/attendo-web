'use client';
import { Button } from '@attendo/ui/components/button';
import { useEffect } from 'react';

function loadAgain() {
  window.location.reload();
}

/** Loads the page that the offline page stands in for: on a press, and once there is a connection. */
export function TryAgain({ label }: { label: string }) {
  useEffect(() => {
    window.addEventListener('online', loadAgain);
    return () => {
      window.removeEventListener('online', loadAgain);
    };
  }, []);
  return <Button onClick={loadAgain}>{label}</Button>;
}
