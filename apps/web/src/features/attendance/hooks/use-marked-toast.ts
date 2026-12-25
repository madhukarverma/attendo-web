'use client';
import type { Mark } from '@attendo/core';
import { useToast } from '../../../lib/toasts';
import type { MarkingCopy } from '../components/copy';
import { markedText } from '../components/mark-text';

/** The toast once a mark is saved, which offers to undo that very one (ATT-F-030). */
export function useMarkedToast(copy: MarkingCopy['marked']) {
  const toast = useToast('marked');
  return (name: string, mark: Mark | null, undo: () => void) => {
    toast(markedText(name, mark, copy), { label: copy.undo, onClick: undo });
  };
}
