'use client';
import { useEffect, useRef } from 'react';
import type { FieldsCopy } from './copy';

// The browser's own check for the rules that `type="email"` and `minLength` can't state: the
// email and name fields set their message from en.json as the student types. A field that breaks
// its rule holds back the submit like a required field, so the form's schema never refuses what
// the student typed, and SYS-900 is left for a tampered request. An empty field is left to
// `required`.

export interface CheckedFieldProps {
  copy: FieldsCopy;
  value: string;
  onChange: (value: string) => void;
}

export function useValidity(value: string, valid: (value: string) => boolean, message: string) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.setCustomValidity(value === '' || valid(value) ? '' : message);
  }, [value, valid, message]);
  return ref;
}
