import type { OnboardingCopy } from '../../onboarding';

// Settings › Academics' words (ONB-F-006), and those that change a subject elsewhere (8.4), resolved
// on the server from messages/en.json (spec 4.7) and handed to the client parts, as in the other
// settings sections. The onboarding steps it shows bring their own copy (OnboardingCopy).

/** The subject form's words (8.4). Onboarding names the fields that "Add another subject" has too. */
export interface SubjectFormCopy extends Pick<
  OnboardingCopy['subjects'],
  'name' | 'code' | 'type' | 'types' | 'problems'
> {
  target: string;
  /** Keeps {percent}, the college's minimum. */
  targetNote: string;
  lectureHours: string;
  lectureHoursNote: string;
  credits: string;
  colour: string;
  /** By colour index (9.2). */
  colours: readonly string[];
  save: string;
  cancel: string;
}

/** Adding, editing, archiving and restoring a subject, wherever it is. */
export interface SubjectsCopy {
  subjects: {
    title: string;
    /** "Your subjects for {semester}. ...", with {semester} left in for the client. */
    lead: string;
    noneYet: string;
    none: string;
    add: string;
    addTitle: string;
    editTitle: string;
    edit: string;
    archive: string;
    restore: string;
    archived: string;
    /** These keep {name} for the client. */
    editNamed: string;
    archiveNamed: string;
    restoreNamed: string;
    added: string;
    /** Keeps {count}. */
    addedMany: string;
    saved: string;
    archivedOne: string;
    restoredOne: string;
  };
  form: SubjectFormCopy;
  /** "Add from my programme's courses" (8.4). */
  courses: {
    title: string;
    thisSemester: string;
    electives: string;
    /** By semester: "Semester I" first. */
    semesters: readonly string[];
    none: string;
    archived: string;
    back: string;
    add: string;
  };
  /** Names the button that closes the form's sheet. */
  close: string;
  /** SYS-900's message, for a change the device couldn't save. */
  failed: string;
  retry: string;
  reportProblem: string;
}

/** What a screen shows a student without subjects (9.12). */
export type NoSubjectsCopy = Record<'title' | 'text' | 'action', string>;

export interface AcademicsCopy extends SubjectsCopy {
  context: {
    title: string;
    college: string;
    programme: string;
    semester: string;
    note: string;
    change: string;
    changeCollege: string;
    save: string;
    cancel: string;
  };
  pick: { title: string; lead: string; save: string };
  /** Moving to the next semester (ACAD-F-002). All but `action` keep {semester} for the client. */
  move: {
    action: string;
    title: string;
    /** {semester} is the one to leave, as in `done`. */
    lead: string;
    doneTitle: string;
    done: string;
  };
  loading: string;
  stillLoading: string;
}

/** Home's card for the move (ACAD-F-002). */
export interface NextSemesterCopy {
  /** Before the semester's first day, and from then on; both keep {semester} and {day}. */
  starts: string;
  started: string;
  text: string;
  /** Keeps {semester}. */
  setUp: string;
  later: string;
  /** By number: "Semester I" first. */
  semesters: readonly string[];
}
