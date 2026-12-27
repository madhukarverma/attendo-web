'use client';
import { Button } from '@attendo/ui/components/button';
import { Card } from '@attendo/ui/components/card';
import { Nucleotide } from '@attendo/ui/components/nucleotide';
import { useEffect, useId, useState } from 'react';
import { WELCOME_PARAM } from '../../../lib/routing/welcome';

// Onboarding's finish (spec 8.2): a one-time welcome card on Home, on which the three mascots
// slide together once (9.7). Onboarding opens `/app?welcome=1` (WELCOME_PARAM); the card takes the
// parameter out of the address straight away, so a reload, a bookmark or Back never shows it again.
// "Got it" puts it away and hands focus to the page's heading, so a keyboard or screen reader user
// isn't left on nothing.

export interface WelcomeCardProps {
  title: string;
  text: string;
  dismissLabel: string;
}

export function WelcomeCard({ title, text, dismissLabel }: WelcomeCardProps) {
  const [open, setOpen] = useState(true);
  const titleId = useId();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(WELCOME_PARAM)) return;
    url.searchParams.delete(WELCOME_PARAM);
    // Next.js keeps its router in step with history.replaceState.
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);
  if (!open) return null;
  return (
    <Card as="section" className="flex flex-col items-start gap-3" aria-labelledby={titleId}>
      {/* Without the room around its first shape, in line with the words. */}
      <Nucleotide size={96} className="-ml-4" />
      <h2 id={titleId} className="text-h3">
        {title}
      </h2>
      <p className="text-ink-2">{text}</p>
      <Button
        variant="secondary"
        onClick={(event) => {
          const main = event.currentTarget.closest('main');
          main?.querySelector<HTMLElement>('h1[tabindex="-1"]')?.focus();
          setOpen(false);
        }}
      >
        {dismissLabel}
      </Button>
    </Card>
  );
}
