import type { TermMarks } from './term-marks';

// What Classes shows, for the page that a subject's name opens: that page stands complete at once,
// before it has read the device, so the name can grow into its title (MOT-U-010).

let shown: TermMarks | null = null;

/** Keeps what Classes shows now, until the function it returns is called. */
export function handOver(marks: TermMarks | null): () => void {
  shown = marks;
  return () => {
    shown = null;
  };
}

/** What Classes shows of a subject; null when it doesn't have it, or isn't open. */
export function handedOver(subjectId: string): TermMarks | null {
  const subject = shown?.subjects.find(({ id }) => id === subjectId);
  if (!shown || !subject) return null;
  return {
    subjects: [subject],
    marks: shown.marks.filter((mark) => mark.subject_id === subjectId),
  };
}
