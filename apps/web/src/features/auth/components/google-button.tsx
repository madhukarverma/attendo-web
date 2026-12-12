'use client';
import { Button } from '@attendo/ui/components/button';
// The /ssr build, like the UI kit's icons: it has no context provider, so it adds less to the page.
import { GoogleLogoIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { GOOGLE_FLOW } from '../server/callback';

// AUTH-F-001 and AUTH-F-009: Google sign-in starts in the browser (signInWithOAuth) and comes
// back to /auth/callback, which sends failures to /sign-in with AUTH-106 or AUTH-107. The
// Supabase client loads only when the button is pressed, so it stays out of the page's first
// load (PERF-N-003).

/** The callback address: `flow=google` marks Google's failures, `next` survives the trip. */
export function googleRedirect(origin: string, next: string | undefined): string {
  const params = new URLSearchParams({ flow: GOOGLE_FLOW });
  if (next !== undefined) params.set('next', next);
  return `${origin}/auth/callback?${params.toString()}`;
}

export interface GoogleButtonProps {
  label: string;
  /** A safe path to open after sign-in (4.3). */
  next?: string;
  /** Google couldn't be reached: the form shows AUTH-107. */
  onUnavailable: () => void;
}

export function GoogleButton({ label, next, onUnavailable }: GoogleButtonProps) {
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    try {
      const { createSupabaseBrowserClient } = await import('../../../lib/supabase/browser');
      const { error } = await createSupabaseBrowserClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: googleRedirect(window.location.origin, next) },
      });
      // Without an error the browser is already on its way to Google.
      if (!error) return;
    } catch {
      // The client didn't load (offline, say): the same answer as Google refusing.
    }
    setPending(false);
    onUnavailable();
  }

  return (
    <Button
      variant="secondary"
      className="w-full"
      icon={<GoogleLogoIcon size={20} weight="bold" />}
      loading={pending}
      onClick={() => {
        void start();
      }}
    >
      {label}
    </Button>
  );
}
