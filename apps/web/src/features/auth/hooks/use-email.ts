'use client';
import { useState, useSyncExternalStore } from 'react';
import { rememberedEmail } from '../components/remembered-email';

const noSubscription = () => () => undefined;

/** The email field's value: what the student types, else the address a sign-up used in this tab. */
export function useEmail() {
  // sessionStorage exists only in the browser: the server renders an empty field.
  const remembered = useSyncExternalStore(noSubscription, rememberedEmail, () => '');
  const [typed, setTyped] = useState<string | null>(null);
  return { email: typed ?? remembered, setEmail: setTyped, remembered };
}
