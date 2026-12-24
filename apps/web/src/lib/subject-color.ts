/** A subject's own colour (9.2), for dots and bars only, never for words. `index` runs 0 to 7. */
export function subjectColor(index: number): string {
  return `var(--subject-${String(index)})`;
}
