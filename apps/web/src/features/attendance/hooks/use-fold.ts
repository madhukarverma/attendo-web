'use client';
import type { IsoDate } from '@attendo/core';
import { useState } from 'react';

/**
 * Whether what is folded on a day shows: once the student has opened it, or as soon as it `matters`,
 * until they close it. Another day begins anew. What clears a mark there doesn't close it either.
 */
export function useFold(date: IsoDate, matters: boolean): [open: boolean, toggle: () => void] {
  const [choice, setChoice] = useState<{ date: IsoDate; open: boolean } | null>(null);
  const known = choice?.date === date ? choice.open : null;
  if (known === null && matters) setChoice({ date, open: true });
  const open = known ?? matters;
  return [
    open,
    () => {
      setChoice({ date, open: !open });
    },
  ];
}
