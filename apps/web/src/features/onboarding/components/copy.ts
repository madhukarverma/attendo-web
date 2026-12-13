import type { SubjectProblem } from '@attendo/core';

// The onboarding screens' words, resolved on the server from messages/en.json (spec 4.7) and
// handed to the client steps, as in the auth screens.

export type ShownCode = 'SYS-500' | 'SYS-900' | 'SYNC-201' | 'SYNC-202' | 'SYNC-203' | 'SYNC-204';

export interface OnboardingCopy {
  title: string;
  retry: string;
  /** "Step {step} of 4", one per step. */
  progress: [string, string, string, string];
  continue: string;
  back: string;
  reportProblem: string;
  errors: Record<ShownCode, string>;
  college: { title: string; lead: string; legend: string; emptyTitle: string; emptyText: string };
  semester: {
    title: string;
    lead: string;
    programme: string;
    /** "Programme: {name}", when the college has one programme. */
    programmeNamed: string;
    semester: string;
    /** "Semester I" to "Semester XII". */
    names: string[];
    emptyTitle: string;
    emptyText: string;
  };
  subjects: {
    title: string;
    lead: string;
    courses: string;
    noCourses: string;
    /** "{slot}: choose one", with {slot} left in for the client. */
    electiveLegend: string;
    notDecided: string;
    added: string;
    addTitle: string;
    addOpen: string;
    name: string;
    code: string;
    type: string;
    types: { theory: string; lab: string; other: string };
    add: string;
    remove: string;
    /** "Remove {name}", with {name} left in for the client: the button's accessible name. */
    removeNamed: string;
    problems: Record<SubjectProblem, string>;
  };
  group: { title: string; lead: string; text: string; finish: string };
}

/** The help page for a code, until the feedback form (FDB-F-001, Stage 8). */
export function helpHref(code: string): string {
  return `/help/errors/${code}`;
}

/** Fills `{name}`-style slots in a string that was resolved on the server. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (slot, key: string) => values[key] ?? slot);
}
