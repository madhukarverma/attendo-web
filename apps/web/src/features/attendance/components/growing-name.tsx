'use client';
import { useMotionRootMode } from '@attendo/ui/components/motion-root';
import { ViewTransition } from 'react';

/**
 * A subject's short name, on its card and as its page's title: the page opens with the one growing
 * into the other (MOT-U-010), where the browser has the View Transitions API. None mode never uses
 * it. Its timing is in globals.css.
 */
export function GrowingName({ id, name }: { id: string; name: string }) {
  // A box as wide as the name, so that both are the same shape.
  const text = <span className="inline-block max-w-full">{name}</span>;
  if (useMotionRootMode() === 'none') return text;
  return (
    <ViewTransition name={`subject-${id}`} default="none" share="auto">
      {text}
    </ViewTransition>
  );
}
