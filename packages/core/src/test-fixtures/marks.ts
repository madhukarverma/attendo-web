// Marks for tests only.
import type { Mark } from '../attendance/summary';

/** `present` single classes attended and `absent` single classes missed. */
export function marks(present: number, absent: number): Mark[] {
  return [
    ...Array.from({ length: present }, (): Mark => ({ status: 'present', sessions: 1 })),
    ...Array.from({ length: absent }, (): Mark => ({ status: 'absent', sessions: 1 })),
  ];
}
