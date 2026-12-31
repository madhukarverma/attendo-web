import { PREPAINT_SCRIPT } from '../lib/appearance/appearance';

/** What a new visit begins with in jsdom: the pre-paint script, on a page of this student's. */
export function runPrepaint(student?: string): void {
  const script = document.createElement('script');
  if (student !== undefined) script.dataset.student = student;
  script.textContent = PREPAINT_SCRIPT;
  document.head.append(script);
  script.remove();
}
