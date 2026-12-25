import type { TermMarks } from './term-marks';

// What Classes shows of a subject when its name is pressed, for the page that this opens: it stands
// complete at once, before it has read the device, so the name can grow into its title (MOT-U-010).

let handed: TermMarks | null = null;

/** Keeps one subject with its marks for its page. */
export function handOver(subject: TermMarks): void {
  handed = subject;
}

/** What was handed over, if it is this subject. */
export function handedOver(subjectId: string): TermMarks | null {
  return handed?.subjects.at(0)?.id === subjectId ? handed : null;
}

/** The page has it. Opened again later, it would be out of date. */
export function dropHandedOver(): void {
  handed = null;
}
