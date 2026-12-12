// The onboarding steps' inputs (SEC-S-007, spec 4.6): the same Zod schemas check them in the
// browser, before a step calls its server action, and again in the action. Strict, so an unknown
// key is refused. Written with `zod/mini` and loaded only when a step saves: /onboarding counts
// against the 150 KB public budget (PERF-N-003). Whether a choice fits the college's pack is
// checked by set_academic_context (SEC-S-004).
import { z } from 'zod/mini';

/** ONB-F-001: the college. */
export const collegeSchema = z.strictObject({ institutionId: z.uuid() });

/** ONB-F-002: the college again, the programme and the term picked for the semester. */
export const semesterSchema = z.strictObject({
  institutionId: z.uuid(),
  programmeId: z.uuid(),
  termId: z.uuid(),
});

export type CollegeInput = z.infer<typeof collegeSchema>;
export type SemesterInput = z.infer<typeof semesterSchema>;
