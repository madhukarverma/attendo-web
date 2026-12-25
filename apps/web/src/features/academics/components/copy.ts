import type { OnboardingCopy } from '../../onboarding';

// Settings › Academics' words (ONB-F-006), resolved on the server from messages/en.json (spec
// 4.7) and handed to the client parts, as in the other settings sections. The onboarding steps
// it shows bring their own copy (OnboardingCopy).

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

export interface AcademicsCopy {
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
    saved: string;
    archivedOne: string;
    restoredOne: string;
  };
  form: SubjectFormCopy;
  loading: string;
  stillLoading: string;
  /** SYS-900's message, for a change the device couldn't save. */
  failed: string;
  reportProblem: string;
}
