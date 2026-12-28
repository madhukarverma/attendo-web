'use client';
import { useState } from 'react';
import { useInBrowser } from '../../../lib/use-in-browser';
import { rememberedEmail } from '../components/remembered-email';

/** The email field's value: what the student types, else the address a sign-up used in this tab. */
export function useEmail() {
  // sessionStorage exists only in the browser: the server renders an empty field.
  const remembered = useInBrowser(rememberedEmail, '');
  const [typed, setTyped] = useState<string | null>(null);
  return { email: typed ?? remembered, setEmail: setTyped, remembered };
}
